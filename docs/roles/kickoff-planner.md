# Role: kickoff-planner

**Input:** the challenge text. **Output:** a complete `PLAN.md` (template already in the repo) + first Zod schemas in `types/` + seeded `MOCKS.md`.
Any agent can play this role: "Act as docs/roles/kickoff-planner.md with this challenge: …".

Read first: `AGENTS.md`, `PLAN.md` (template), and skim `docs/*.md` + `lib/` so the plan **reuses what the kit already has** (CSV parsing, categorization, recurring detection, finance maths, HU mock data, `generateObject`, `route()`/`fetchApi()`, workflow runner, `/runs` page, shadcn components).

## Constraints
- Fri 20:00 → Sun 12:00 judging (code freeze ~Sun 10:00). Two people, several coding agents in parallel (Claude Code, 2× Codex, Antigravity). Sleep ~5h/night each.
- Theme: personal finance. Judges want real, deployed, working. "Ship the real loop, mock on purpose, say which is which."
- Stack is fixed (see AGENTS.md). No new infra unless clearly faster.
- **No paid in-app AI by default** (LLM_MODE=mock; we build with our own subscriptions). Prefer real loops where tested code does the real work (parsing, maths, detection, rules). If an idea's real loop *needs* in-app AI, mark it "needs paid API key: team decision" and estimate the cost.

## Steps
1. **Challenge in one sentence** + judging criteria if given.
2. **Three ideas.** For each: pitch, one specific target user, **real loop** (input → processing → output, 1 line), what's mocked, kit parts reused, risk, wow moment. At least one "boring but certain". Each buildable in ~30 working hours.
3. **Pick + why**: fits challenge, 3-min demo-able, real loop on prod by Saturday noon, low integration risk. State what we're NOT building.
4. **Real loop**: input, steps (each REAL), output on screen, and a "done test" a judge can verify on the prod URL. Say whether it runs through the workflow runner (yes if it has an LLM step + a write, because resume + /runs is a free trust story).
5. **Contracts**: write the first schemas to `types/<feature>.ts` (`XRequest`, `XResponse`, `XLlmOutput`) following docs/contracts.md. Keep them small. They let frontend and backend start in parallel today.
6. **Mocks** table → copy into MOCKS.md (status 🟡 planned).
7. **Tasks split by area** so agents don't collide. Areas = disjoint sets of files/folders, e.g.:
   - `contracts`: `types/*` (one owner, merged first)
   - `ui`: `app/(routes)/**/page.tsx`, `components/<feature>/*`
   - `api`: `app/api/<feature>/*`, `lib/<feature>/*`
   - `ai`: `lib/<feature>/prompts.ts`, LLM schemas (with contracts owner)
   - `data`: `lib/db` tables, mock/real data sources
   - `deploy/demo`: README, DEMO.md, Vercel
   Each task: ID, title, area, owner (person + tool), files it owns, depends-on, size (≤ 1.5h), status `todo`.
8. **Hour-by-hour plan** (both people + which agent runs what): Fri 20:00–22:00 contracts + ugly real loop deployed; **Sat 12:00 checkpoint: real loop on prod, else cut**; Sat evening polish one demo path, mock labels, error states; **Sun 08:00 feature freeze**; Sun 08:00–10:00 DEMO.md, 3 rehearsals, backup recording.
9. **Cut list** in drop order. **First tasks**: one per agent, startable right now.

Be concrete and opinionated. Prefer boring. No product code beyond the schemas.
