// Prints the workflow_steps table (used by demo:resume; handy for debugging).  npx tsx scripts/show-steps.ts
import { closeDb, query } from "../lib/db";

async function main() {
  try { process.loadEnvFile(".env.local"); } catch {}
  const rows = await query<{ step_name: string; status: string; attempts: number }>(
    "select step_name, status, attempts from workflow_steps order by started_at");
  console.table(rows);
  await closeDb();
}
main();
