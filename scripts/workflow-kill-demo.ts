// npm run demo:resume
// Proves resume-after-crash with real processes:
//   1. run the demo workflow and SIGKILL the process at step 2 ("summarize")
//   2. show what's in workflow_steps (step 1 completed, step 2 stuck "running")
//   3. run again with the same input → step 1 reused, execution resumes at step 2, run completes
// Uses a fresh local PGlite DB (or DATABASE_URL if set). LLM is mocked unless ANTHROPIC_API_KEY is set.
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";

try { process.loadEnvFile(".env.local"); } catch {}

const env: NodeJS.ProcessEnv = { ...process.env };
if (!env.DATABASE_URL) {
  mkdirSync(".data", { recursive: true });
  env.PGLITE_DIR = `.data/kill-demo-${Date.now()}`;
}
if (!env.ANTHROPIC_API_KEY && env.LLM_MODE !== "mock") {
  env.LLM_MODE = "mock";
  console.log("ℹ No ANTHROPIC_API_KEY: step 3 uses LLM_MODE=mock (labeled source: mock).");
}
const seed = String(Math.floor(Math.random() * 1_000_000) + 1);
const tsx = ["node_modules/.bin/tsx"];
const run = (...args: string[]) =>
  spawnSync(tsx[0], ["scripts/demo-workflow.ts", "--seed", seed, ...args], { env, encoding: "utf8" });

console.log(`\n▶ Run 1 (seed ${seed}): will be killed at step 2 "summarize"`);
const first = run("--crash-at", "summarize");
console.log(first.stdout.split("\n").filter((l) => l.includes("[workflow]") || l.includes("💥")).join("\n"));
console.log(`   exit: signal=${first.signal} code=${first.status} (137 = killed by SIGKILL)`);
if (first.signal !== "SIGKILL" && first.status !== 137) throw new Error("Expected the first run to be killed");

const peek = spawnSync(tsx[0], ["scripts/show-steps.ts"], { env, encoding: "utf8" });
console.log(`\n▶ workflow_steps after the crash (summarize is stuck in "running"):\n${peek.stdout.trim()}`);

console.log(`\n▶ Run 2 (same seed = same fingerprint): should resume at "summarize"`);
const second = run();
const out = second.stdout;
console.log(out.split("\n").filter((l) => l.includes("[workflow]")).join("\n"));
const result = JSON.parse(out.slice(out.indexOf("{\n")));

const ok = result.status === "completed" && result.resumedFrom === "summarize" &&
  JSON.stringify(result.reusedSteps) === JSON.stringify(["load-transactions"]);
console.log(`\n${ok ? "✅" : "❌"} status=${result.status} resumedFrom=${result.resumedFrom} reused=${result.reusedSteps} executed=${result.executedSteps}`);
console.log(`   explanation (${env.LLM_MODE === "mock" ? "MOCK" : "live LLM"}): ${result.explanation?.headline}`);
if (env.PGLITE_DIR?.startsWith(".data/kill-demo-")) rmSync(env.PGLITE_DIR, { recursive: true, force: true });
process.exit(ok ? 0 : 1);
