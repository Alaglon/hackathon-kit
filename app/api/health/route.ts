// GET /api/health → is the deploy alive and configured? First thing to open after every deploy.
import { dbMode, query } from "@/lib/db";
import { LLM_MOCKED, MODEL } from "@/lib/llm";

export const dynamic = "force-dynamic";

export async function GET() {
  let db = "ok";
  try {
    await query("select 1");
  } catch (error) {
    db = `error: ${error instanceof Error ? error.message : String(error)}`;
  }
  return Response.json({
    ok: true,
    anthropicKeySet: Boolean(process.env.ANTHROPIC_API_KEY),
    llmMode: LLM_MOCKED ? "mock" : "live",
    model: MODEL,
    db,
    dbMode: dbMode(), // "pglite-memory" in prod = no DATABASE_URL yet (runs vanish on cold start)
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
  });
}
