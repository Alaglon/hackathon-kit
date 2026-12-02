// Runs the 3-step demo workflow once from the command line.
//   npx tsx scripts/demo-workflow.ts --seed 42 [--crash-at summarize]
// --crash-at kills THIS process with SIGKILL right as that step starts (a real "kill -9", not a thrown error).
import { closeDb } from "../lib/db";
import { runDemoWorkflow } from "../lib/workflow/demo";

try { process.loadEnvFile(".env.local"); } catch {}

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
};
const seed = Number(arg("seed") ?? 42);
const crashAt = arg("crash-at");

async function main() {
const result = await runDemoWorkflow({ seed, months: 3 }, {
  beforeStep: (step) => {
    if (step === crashAt) {
      console.log(`💥 killing process (SIGKILL) at step "${step}"`);
      process.kill(process.pid, "SIGKILL");
    }
  },
});
console.log(JSON.stringify(result, null, 2));
await closeDb();
process.exit(result.status === "completed" ? 0 : 1);
}
main();
