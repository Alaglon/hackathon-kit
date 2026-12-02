# Hackathon Kit: AI Builders Hackathon Budapest (personal finance)

A prep repo that gets any coding agent (Claude Code, Codex, Antigravity) from **challenge text → deployed working demo** fast.
**No product features here**, only tooling, scaffolding, contracts and domain knowledge.

- **Live:** https://hackathon-kit-ten.vercel.app (`/api/health`, `/runs`)
- **Rules, stack, repo map:** [AGENTS.md](AGENTS.md) (every agent reads it; `CLAUDE.md` just imports it)

What's inside:
- Next.js 16 + shadcn/ui + Tailwind starter, deployed on Vercel
- **Zod contracts** in `types/`: routes validate input + output, frontend validates responses, `mockFromSchema` for stubs
- **LLM calls** with structured output → validation → one retry with the error → typed fallback (`lib/llm.ts`)
- **Workflow runner** with fingerprints, step keys, resume-from-failure, and a `/runs` observability page
- Tested **finance helpers**: HUF/EUR money, bank CSV parsing, categorization, subscription detection, savings/loan/APR maths
- **Mock data**: realistic Hungarian users and transactions, always labeled
- **Docs + roles** in `docs/` (tool-neutral), Claude skills/agents/`/kickoff` as thin wrappers

---

## Friday in 5 minutes

```bash
git clone https://github.com/Alaglon/hackathon-kit.git && cd hackathon-kit
npm install                       # ~1 min
cp .env.example .env.local        # no keys needed (in-app AI is mocked by default: LLM_MODE=mock)
npm run dev                       # http://localhost:3000 → "Ask Claude" · http://localhost:3000/runs → run the demo workflow
npm test                          # everything green
```
No database setup: locally it's PGlite (real Postgres in WASM) in `.data/`.

At the reveal (18:45):
- **Claude Code:** `/kickoff <paste the full challenge text>`
- **Codex / Antigravity:** "Act as docs/roles/kickoff-planner.md with this challenge: <text>"

You get `PLAN.md` (3 ideas, a pick, the real loop, tasks split by area with owner + tool, hour-by-hour plan), the first Zod schemas in `types/`, and seeded `MOCKS.md`. Then each agent gets: *"Follow docs/roles/builder.md. Your task: T2 in PLAN.md."* Deploy the ugly real loop by ~22:00.

## Working with several agents
- One branch or **git worktree** per task (`git worktree add ../kit-T3 -b T3-slug`), merge to main often, `npm run check` before merging.
- Before stopping, every agent updates **HANDOFF.md** (newest on top) and its row in **PLAN.md**.
- Stay in your task's files. Contract changes go through the `types/` owner.
- Tool setup (Codex, Antigravity): [docs/multi-agent.md](docs/multi-agent.md).

## Commands
| Command | |
|---|---|
| `npm run dev` | local dev server |
| `npm test` | all tests (Vitest) |
| `npm run check` | typecheck + tests + build. Run before every merge/deploy |
| `npm run mock` | mock users/transactions → `mock-data/` |
| `npm run demo:resume` | kill -9 a workflow mid-step, rerun, watch it resume |
| `npx vercel deploy --prod` | deploy |

## Deploying (first time on a machine)
1. `npx vercel login` → `npx vercel link` (pick `hackathon-kit`) → `npx vercel env pull .env.local`
2. `npm run check && npx vercel deploy --prod`
3. `<prod-url>/api/health` should show `ok: true`, `llmMode: "mock"` (no paid AI by default), `dbMode: "neon"` once Neon is added.

**AI costs:** you build with your own Claude Code / Codex / Antigravity subscriptions. The deployed app doesn't use a paid AI key by default. Features that would call an LLM return schema-valid output labeled MOCK. To turn real in-app AI on later, see the top of [docs/llm-patterns.md](docs/llm-patterns.md).

New env var → `npx vercel env add NAME production` → redeploy. Database → Vercel → Storage → Neon. Broken → [docs/deploy.md](docs/deploy.md).

## Where things are
See the repo map in [AGENTS.md](AGENTS.md). Knowledge: [docs/](docs/). Roles: [docs/roles/](docs/roles/).
