// One function: query(sql, params) → rows. Same SQL everywhere (it's Postgres in all three modes):
//   DATABASE_URL set   → Neon Postgres (production; Vercel → Storage → Neon)
//   local, no URL      → PGlite (real Postgres compiled to WASM) persisted in .data/pglite. Zero setup.
//   Vercel, no URL     → PGlite in memory. ⚠ MOCK persistence: data disappears on cold start. Shown in the UI.
import { neon } from "@neondatabase/serverless";
import type { PGlite } from "@electric-sql/pglite";

export type DbMode = "neon" | "pglite-file" | "pglite-memory";

export function dbMode(): DbMode {
  if (process.env.DATABASE_URL) return "neon";
  const dir = pgliteDir();
  return dir.startsWith("memory://") ? "pglite-memory" : "pglite-file";
}
function pgliteDir() {
  return process.env.PGLITE_DIR || (process.env.VERCEL ? "memory://" : ".data/pglite");
}

let pglite: Promise<PGlite> | null = null;
async function getPglite() {
  pglite ??= import("@electric-sql/pglite").then(async ({ PGlite }) => {
    const dir = pgliteDir();
    if (!dir.startsWith("memory://")) (await import("node:fs")).mkdirSync(dir, { recursive: true }); // fresh clone: no .data/ yet
    const db = new PGlite(dir);
    await db.waitReady;
    return db;
  });
  return pglite;
}

export async function query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  if (process.env.DATABASE_URL) {
    return (await neon(process.env.DATABASE_URL).query(sql, params)) as T[];
  }
  const db = await getPglite();
  return (await db.query<T>(sql, params)).rows;
}

/** For multi-statement DDL (create table …; create index …). No params. */
export async function exec(sql: string): Promise<void> {
  if (process.env.DATABASE_URL) {
    const run = neon(process.env.DATABASE_URL);
    for (const stmt of sql.split(";").map((s) => s.trim()).filter(Boolean)) await run.query(stmt);
    return;
  }
  await (await getPglite()).exec(sql);
}

/** Close the local DB (scripts/tests) so the process can exit cleanly. */
export async function closeDb() {
  if (pglite) await (await pglite).close();
  pglite = null;
}
