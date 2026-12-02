import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, ".") } },
  test: {
    include: ["lib/**/*.test.ts"],
    // Tests never touch a real DB or a real LLM: in-memory Postgres (PGlite) + mocked LLM.
    env: { PGLITE_DIR: "memory://", LLM_MODE: "mock", DATABASE_URL: "", ANTHROPIC_API_KEY: "" },
  },
});
