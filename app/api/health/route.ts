// GET /api/health → is the deploy alive and configured? First thing to open after every deploy.
import { hasDb, sql } from "@/lib/db";
import { MODEL } from "@/lib/llm";

export const dynamic = "force-dynamic";

export async function GET() {
  let db = "not configured (optional)";
  if (hasDb()) {
    try {
      await sql()`select 1`;
      db = "ok";
    } catch (error) {
      db = `error: ${error instanceof Error ? error.message : String(error)}`;
    }
  }
  return Response.json({
    ok: true,
    anthropicKeySet: Boolean(process.env.ANTHROPIC_API_KEY),
    model: MODEL,
    db,
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
  });
}
