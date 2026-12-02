// Optional Postgres (Neon). Usage:  const rows = await sql()`select * from users where id = ${id}`;
// Tagged template = parameters are escaped automatically (no SQL injection). No ORM on purpose.
import { neon } from "@neondatabase/serverless";

export const hasDb = () => Boolean(process.env.DATABASE_URL);

export function sql() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. See .env.example (Neon via Vercel → Storage).");
  }
  return neon(process.env.DATABASE_URL);
}
