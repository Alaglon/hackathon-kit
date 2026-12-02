// GET /api/runs → recent workflow runs with their steps (same data as the /runs page). Handy for curl/agents.
import { listRuns } from "@/lib/workflow/runner";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ ok: true, data: await listRuns(20) });
}
