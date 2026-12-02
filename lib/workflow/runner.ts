// Tiny workflow runner: fingerprints, step keys, stored step results, resume-from-failure.
//
//   const result = await runWorkflow("my-flow", input, async (run) => {
//     const a = await run.step("load", { id }, async () => loadThing(id));
//     const b = await run.step("explain", a, async (ctx) => generateObject({ ..., headers: ctx.headers }));
//     await run.step("save", b, async (ctx) => saveOnce(b, ctx.stepKey)); // side effect keyed by stepKey
//     return b;
//   });
//
// - Run fingerprint = sha256(workflow name + normalized input). Same input → same fingerprint → same run.
// - Step key        = sha256(run fingerprint + step name + normalized step input).
// - Before running a step we look up its key in `workflow_steps`:
//     completed → skip it and reuse the stored output (no second LLM bill, no second side effect)
//     failed / missing / left "running" by a killed process → run it (again)
//   So a rerun resumes from the first failed or missing step.
// - ctx.headers carries x-run-fingerprint + x-step-key: pass them to every HTTP/LLM/MCP call. Everything is logged.
// Limits (on purpose): no queue, no locking between two *simultaneous* runs of the same input, outputs must be JSON.
import { createHash, randomUUID } from "node:crypto";
import type { z } from "zod";
import { exec, query } from "@/lib/db";
import type { RunSummary, StepRecord } from "@/types/workflow";

export const WORKFLOW_DDL = `
create table if not exists workflow_steps (
  step_key        text primary key,
  run_fingerprint text not null,
  workflow_name   text not null,
  step_name       text not null,
  step_index      int  not null,
  status          text not null check (status in ('running', 'completed', 'failed')),
  output          jsonb,
  error           text,
  attempts        int  not null default 1,
  attempt_id      text not null,
  started_at      timestamptz not null default now(),
  finished_at     timestamptz
);
create index if not exists workflow_steps_run_idx on workflow_steps (run_fingerprint, step_index)`;

let ready: Promise<void> | null = null;
export const ensureWorkflowTable = () => (ready ??= exec(WORKFLOW_DDL).catch((e) => { ready = null; throw e; }));

// ---------- hashing ----------

/** Deterministic JSON: sorted keys, undefined dropped, strings trimmed, Dates as ISO. */
export function normalize(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value as object).sort()
        .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
        .map((k) => [k, normalize((value as Record<string, unknown>)[k])]),
    );
  }
  return value;
}
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const runFingerprint = (workflowName: string, input: unknown) =>
  sha256(`${workflowName}\n${JSON.stringify(normalize(input))}`);
export const stepKey = (fingerprint: string, stepName: string, stepInput: unknown) =>
  sha256(`${fingerprint}\n${stepName}\n${JSON.stringify(normalize(stepInput))}`);

// ---------- running ----------

export type StepContext = {
  runFingerprint: string;
  stepKey: string;
  stepName: string;
  /** Send these on every outgoing HTTP / LLM / MCP call so logs line up across systems. */
  headers: { "x-run-fingerprint": string; "x-step-key": string };
  /** Give this to external APIs that support idempotency keys (payments, emails…). */
  idempotencyKey: string;
};

export type Run = {
  fingerprint: string;
  step<T>(name: string, input: unknown, fn: (ctx: StepContext) => Promise<T>, schema?: z.ZodType<T>): Promise<T>;
};

export type RunResult<O> = {
  runFingerprint: string;
  status: "completed" | "failed";
  output: O | null;
  error: string | null;
  failedStep: string | null;
  executedSteps: string[];
  reusedSteps: string[];
};

const log = (event: Record<string, unknown>) => console.log(`[workflow] ${JSON.stringify(event)}`);

export async function runWorkflow<O>(
  workflowName: string,
  input: unknown,
  body: (run: Run) => Promise<O>,
): Promise<RunResult<O>> {
  await ensureWorkflowTable();
  const fingerprint = runFingerprint(workflowName, input);
  const attemptId = randomUUID(); // identifies THIS execution; a "running" row with another id was interrupted
  const executedSteps: string[] = [];
  const reusedSteps: string[] = [];
  let index = 0;
  let failedStep: string | null = null;
  const short = (h: string) => h.slice(0, 12);

  const run: Run = {
    fingerprint,
    async step(name, stepInput, fn, schema) {
      const key = stepKey(fingerprint, name, stepInput);
      const stepIndex = index++;
      const ctx: StepContext = {
        runFingerprint: fingerprint,
        stepKey: key,
        stepName: name,
        headers: { "x-run-fingerprint": fingerprint, "x-step-key": key },
        idempotencyKey: key,
      };

      // 1. Already done? Reuse the stored output, don't execute.
      const [existing] = await query<{ status: string; output: unknown }>(
        "select status, output from workflow_steps where step_key = $1", [key]);
      if (existing?.status === "completed") {
        reusedSteps.push(name);
        log({ workflow: workflowName, run: short(fingerprint), step: name, key: short(key), status: "reused" });
        return (schema ? schema.parse(existing.output) : existing.output) as never;
      }

      // 2. Claim the step key (insert, or take over a failed/interrupted row). Never touches completed rows.
      const claimed = await query(
        `insert into workflow_steps (step_key, run_fingerprint, workflow_name, step_name, step_index, status, attempt_id)
         values ($1, $2, $3, $4, $5, 'running', $6)
         on conflict (step_key) do update
           set status = 'running', attempts = workflow_steps.attempts + 1, attempt_id = excluded.attempt_id,
               error = null, started_at = now(), finished_at = null
         where workflow_steps.status <> 'completed'
         returning step_key`,
        [key, fingerprint, workflowName, name, stepIndex, attemptId]);
      if (claimed.length === 0) {
        // Someone completed it between our read and our claim: reuse theirs.
        const [row] = await query<{ output: unknown }>("select output from workflow_steps where step_key = $1", [key]);
        reusedSteps.push(name);
        return (schema ? schema.parse(row.output) : row.output) as never;
      }

      // 3. Execute and store the result.
      const started = Date.now();
      log({ workflow: workflowName, run: short(fingerprint), step: name, key: short(key), status: "running" });
      try {
        const result = await fn(ctx);
        const output = schema ? schema.parse(result) : result;
        const json = JSON.stringify(output ?? null);
        await query(
          "update workflow_steps set status = 'completed', output = $2::jsonb, finished_at = now() where step_key = $1",
          [key, json]);
        executedSteps.push(name);
        log({ workflow: workflowName, run: short(fingerprint), step: name, key: short(key), status: "completed", ms: Date.now() - started });
        return JSON.parse(json); // same shape whether fresh or reused
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await query(
          "update workflow_steps set status = 'failed', error = $2, finished_at = now() where step_key = $1",
          [key, message]);
        executedSteps.push(name);
        failedStep = name;
        log({ workflow: workflowName, run: short(fingerprint), step: name, key: short(key), status: "failed", error: message });
        throw error;
      }
    },
  };

  try {
    const output = await body(run);
    return { runFingerprint: fingerprint, status: "completed", output, error: null, failedStep: null, executedSteps, reusedSteps };
  } catch (error) {
    return {
      runFingerprint: fingerprint, status: "failed", output: null,
      error: error instanceof Error ? error.message : String(error),
      failedStep, executedSteps, reusedSteps,
    };
  }
}

// ---------- reading (for /runs) ----------

type Row = {
  run_fingerprint: string; workflow_name: string; step_key: string; step_name: string; step_index: number;
  status: StepRecord["status"]; output: unknown; error: string | null; attempts: number;
  started_at: string; finished_at: string | null; duration_ms: number | null;
};

export async function listRuns(limit = 20): Promise<RunSummary[]> {
  await ensureWorkflowTable();
  const rows = await query<Row>(
    `select run_fingerprint, workflow_name, step_key, step_name, step_index, status, output, error, attempts,
            started_at::text as started_at, finished_at::text as finished_at,
            (extract(epoch from (finished_at - started_at)) * 1000)::int as duration_ms
       from workflow_steps
      where run_fingerprint in (
            select run_fingerprint from workflow_steps group by run_fingerprint order by max(started_at) desc limit $1)
      order by step_index`,
    [limit]);

  const runs = new Map<string, RunSummary>();
  for (const r of rows) {
    const run = runs.get(r.run_fingerprint) ?? {
      runFingerprint: r.run_fingerprint, workflowName: r.workflow_name, status: "completed" as const,
      failedStep: null, startedAt: r.started_at, steps: [],
    };
    run.steps.push({
      runFingerprint: r.run_fingerprint, workflowName: r.workflow_name, stepKey: r.step_key, stepName: r.step_name,
      stepIndex: r.step_index, status: r.status, output: r.output, error: r.error, attempts: r.attempts,
      startedAt: r.started_at, finishedAt: r.finished_at, durationMs: r.duration_ms,
    });
    if (r.started_at < run.startedAt) run.startedAt = r.started_at;
    runs.set(r.run_fingerprint, run);
  }
  for (const run of runs.values()) {
    const failed = run.steps.find((s) => s.status === "failed");
    run.status = failed ? "failed" : run.steps.some((s) => s.status === "running") ? "running" : "completed";
    run.failedStep = failed?.stepName ?? null;
  }
  return [...runs.values()].sort((a, b) => {
    const last = (r: RunSummary) => r.steps.reduce((m, s) => (s.startedAt > m ? s.startedAt : m), "");
    return last(b).localeCompare(last(a));
  });
}
