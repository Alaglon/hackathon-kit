import { afterAll, describe, expect, it } from "vitest";
import { closeDb, query } from "@/lib/db";
import { runDemoWorkflow } from "./demo";
import { listRuns, runFingerprint, runWorkflow, stepKey } from "./runner";

afterAll(() => closeDb());

describe("fingerprints", () => {
  it("same input → same fingerprint, regardless of key order / whitespace / undefined", () => {
    const a = runFingerprint("wf", { b: 2, a: " x ", c: undefined });
    const b = runFingerprint("wf", { a: "x", b: 2 });
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(runFingerprint("wf", { a: "y", b: 2 })).not.toBe(a);
    expect(runFingerprint("other", { a: "x", b: 2 })).not.toBe(a);
  });
  it("step key depends on run, step name and step input", () => {
    const k = stepKey("fp", "s", { n: 1 });
    expect(stepKey("fp", "s", { n: 1 })).toBe(k);
    expect(stepKey("fp", "s", { n: 2 })).not.toBe(k);
    expect(stepKey("fp", "t", { n: 1 })).not.toBe(k);
    expect(stepKey("fp2", "s", { n: 1 })).not.toBe(k);
  });
});

describe("resume", () => {
  it("rerun skips completed steps and resumes from the failed one", async () => {
    const calls = { a: 0, b: 0, c: 0 };
    let failB = true;
    const flow = () =>
      runWorkflow("resume-test", { id: 1 }, async (run) => {
        const a = await run.step("a", { id: 1 }, async () => { calls.a++; return 10; });
        const b = await run.step("b", { a }, async () => { calls.b++; if (failB) throw new Error("boom"); return a * 2; });
        return run.step("c", { b }, async () => { calls.c++; return b + 1; });
      });

    const first = await flow();
    expect(first).toMatchObject({ status: "failed", failedStep: "b", error: "boom", executedSteps: ["a", "b"] });

    failB = false;
    const second = await flow();
    expect(second).toMatchObject({ status: "completed", output: 21, reusedSteps: ["a"], executedSteps: ["b", "c"] });
    expect(second.runFingerprint).toBe(first.runFingerprint);
    expect(calls).toEqual({ a: 1, b: 2, c: 1 });

    const third = await flow();
    expect(third).toMatchObject({ status: "completed", output: 21, reusedSteps: ["a", "b", "c"], executedSteps: [] });
    expect(calls).toEqual({ a: 1, b: 2, c: 1 });

    const [row] = await query<{ attempts: number }>(
      "select attempts from workflow_steps where run_fingerprint = $1 and step_name = 'b'", [first.runFingerprint]);
    expect(row.attempts).toBe(2);
  });

  it("a step left 'running' by a killed process is re-run on the next attempt", async () => {
    const fp = runFingerprint("kill-test", { id: 1 });
    const key = stepKey(fp, "b", { id: 1 });
    // Simulate: process died mid-step → row stuck in 'running' with another attempt id.
    await query(
      `insert into workflow_steps (step_key, run_fingerprint, workflow_name, step_name, step_index, status, attempt_id)
       values ($1, $2, 'kill-test', 'b', 1, 'running', 'dead-process')`, [key, fp]);
    let ran = 0;
    const res = await runWorkflow("kill-test", { id: 1 }, async (run) => {
      await run.step("a", { id: 1 }, async () => "a");
      return run.step("b", { id: 1 }, async () => { ran++; return "b"; });
    });
    expect(res.status).toBe("completed");
    expect(ran).toBe(1);
  });

  it("side-effect steps never run twice for the same step key", async () => {
    const sent: string[] = [];
    const flow = () => runWorkflow("side-effect-test", { to: "anna" }, async (run) =>
      run.step("send-email", { to: "anna" }, async (ctx) => { sent.push(ctx.idempotencyKey); return "sent"; }));
    await flow();
    await flow();
    await flow();
    expect(sent).toHaveLength(1);
  });

  it("ctx carries fingerprint + step key headers", async () => {
    let headers: Record<string, string> = {};
    const res = await runWorkflow("headers-test", { x: 1 }, async (run) =>
      run.step("s", { x: 1 }, async (ctx) => { headers = ctx.headers; return 1; }));
    expect(headers["x-run-fingerprint"]).toBe(res.runFingerprint);
    expect(headers["x-step-key"]).toBe(stepKey(res.runFingerprint, "s", { x: 1 }));
  });
});

describe("demo workflow (3 steps)", () => {
  it("fails at summarize, then a rerun resumes from summarize and completes", async () => {
    const failed = await runDemoWorkflow({ seed: 777, months: 2, simulateFailureAt: "summarize" });
    expect(failed).toMatchObject({ status: "failed", executedSteps: ["load-transactions", "summarize"], summary: null });

    const resumed = await runDemoWorkflow({ seed: 777, months: 2 });
    expect(resumed).toMatchObject({
      status: "completed", runFingerprint: failed.runFingerprint, resumedFrom: "summarize",
      reusedSteps: ["load-transactions"], executedSteps: ["summarize", "explain"],
    });
    expect(resumed.summary?.incomeHuf).toBeGreaterThan(0);
    expect(resumed.explanation?.headline).toBeTruthy();

    const run = (await listRuns()).find((r) => r.runFingerprint === failed.runFingerprint)!;
    expect(run.status).toBe("completed");
    expect(run.steps.map((s) => [s.stepName, s.status, s.attempts])).toEqual([
      ["load-transactions", "completed", 1], ["summarize", "completed", 2], ["explain", "completed", 1],
    ]);
  });

  it("/runs data shows where a run failed", async () => {
    const r = await runDemoWorkflow({ seed: 778, months: 1, simulateFailureAt: "explain" });
    const run = (await listRuns()).find((x) => x.runFingerprint === r.runFingerprint)!;
    expect(run).toMatchObject({ status: "failed", failedStep: "explain" });
    expect(run.steps.find((s) => s.stepName === "explain")?.error).toMatch(/Simulated failure/);
  });
});
