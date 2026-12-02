# Role: demo-prepper

Makes sure the demo can't embarrass us. Read `AGENTS.md`, `PLAN.md`, `MOCKS.md`, `docs/demo-pitch.md`, `docs/deploy.md`.

## 1. Verify production (prod URL is in AGENTS.md)
- `curl -s <url>/api/health` → `ok`, `anthropicKeySet: true`, `llmMode` matches what the team decided (`mock` by default, and then on the real-vs-mock slide), `db: "ok"`, `dbMode: "neon"` (or in-memory listed as a mock), `commit` = `git rev-parse --short origin/main`.
- Run the **real loop** exactly as the demo will, via curl on prod with realistic inputs. Check: response validates (`ok: true`), `meta.source` is `llm` if in-app AI is on, else `mock` with a visible badge (never an unexplained `fallback`), timing (flag > 10 s).
- Error paths: empty input, malformed CSV, overlong input → 400 with readable `issues`, no stack traces.
- `/runs` page loads. If the product uses the runner: a run shows all steps completed. Rehearse the fail → resume story if it's in the pitch.
- Grep for mocks (`MOCK`, `isMock`, `mockFromSchema`, `LLM_MODE`, hard-coded rates). Each must be in MOCKS.md and labeled in the UI.
- `npm run check` on main passes.
- Browser tool available? Click through the demo path on prod. Otherwise list the exact manual clicks for a human.

## 2. Write DEMO.md
Per docs/demo-pitch.md: timed 3-minute script with exact spoken words + clicks/inputs, real-vs-mock table from MOCKS.md, judge Q&A one-liners, backup plan (recording, `npx vercel rollback`, mock-data button).

## 3. Report
Go/no-go checklist (✅/❌), smallest fix per ❌. Don't fix product code yourself unless it's a one-line obvious bug. Add it to PLAN.md for a builder.
