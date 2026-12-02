# workflow: fingerprints, step keys, resume

`lib/workflow/runner.ts` (one file) + one table (`workflow_steps`) + one page (`/runs`). No queue, no framework.

## Use it
```ts
import { runWorkflow } from "@/lib/workflow/runner";

const result = await runWorkflow("monthly-report", { userId, month }, async (run) => {
  const txs = await run.step("load", { userId, month }, async () => loadTransactions(userId, month), TxList);
  const summary = await run.step("summarize", txs, async () => summarize(txs), Summary);
  const text = await run.step("explain", summary, async (ctx) => {
    const r = await generateObject({ schema: Explanation, prompt: ..., fallback: ..., headers: ctx.headers });
    if (r.meta.source === "fallback") throw new Error(r.meta.error);   // fail → retried on rerun, not cached
    return r.data;
  }, Explanation);
  await run.step("save", text, async (ctx) => saveReport(text, ctx.idempotencyKey));  // side effect
  return text;
});
// result: { runFingerprint, status, output, error, failedStep, executedSteps, reusedSteps }
```
Reference implementation: `lib/workflow/demo.ts` (3 steps: mock data → finance maths → LLM).

## How it works (the 2-minute explanation)
- **Run fingerprint** = SHA-256(workflow name + normalized input). Normalized means sorted keys, trimmed strings, `undefined` dropped. Same input, same fingerprint, same run.
- **Step key** = SHA-256(run fingerprint + step name + normalized step input). Pass the *data the step depends on* as step input. Then if upstream output changes, the key changes and the step re-runs.
- Each step is a row in `workflow_steps` (run fingerprint, step key, status, output JSON, error, attempts, timestamps).
- Before a step runs we look up its key:
  - `completed` → **skip**, return the stored output (no second LLM bill, no second side effect)
  - `failed`, missing, or `running` left behind by a killed process → run it (attempts + 1)
- So **a rerun resumes from the first failed or missing step**. The optional 4th argument (a Zod schema) validates the output when stored and when reused.
- `ctx.headers` = `{ "x-run-fingerprint", "x-step-key" }`. Send them on every HTTP / LLM / MCP call (`generateObject({ headers })`, `fetch(url, { headers })`, MCP tool params). Every step logs a `[workflow] {...}` JSON line.
- `ctx.idempotencyKey` (= step key): give it to external APIs that support idempotency keys (Stripe-style), or store it in a unique column so a write can't happen twice.

## Honest limits (say them if asked)
- Two **simultaneous** runs of the same input aren't locked against each other. Fine for a demo.
- A process killed *during* a side effect can't know whether it happened. That's why side effects should carry `ctx.idempotencyKey`.
- Outputs must be JSON-serializable. Keep them small (they're stored).
- Changing a workflow's code doesn't change fingerprints. During development use a new seed or input, or delete rows: `delete from workflow_steps where workflow_name = '...'`.

## Prove it
- `npm test` (`lib/workflow/runner.test.ts`): fail → resume, killed-process row → re-run, side effect runs once, headers.
- `npm run demo:resume`: real `kill -9` midway through step 2, then rerun → step 1 reused, resumes at step 2.
- `/runs` page: "Run, fail at step 2", then "Run / resume" with the same seed → step 1 reused, step 2 shows 2 attempts.

## Storage (`lib/db.ts`)
Same SQL everywhere: Neon if `DATABASE_URL` is set, else PGlite (Postgres in WASM) in `.data/pglite` locally, in memory on Vercel. The `/runs` page shows a MOCK badge in that last case. Table created automatically (`ensureWorkflowTable`).
