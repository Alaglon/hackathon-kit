# AGENTS.md: single source of truth for every agent (Claude Code, Codex, Antigravity, …)

AI Builders Hackathon Budapest · personal finance · 40h (Fri 20:00 → Sun 12:00) · 2 people, several agents in parallel.
Event rule: **ship the real loop, mock on purpose, say which is which.** Everything demoed is built after the reveal. This repo is only tooling, scaffolding, contracts and domain knowledge.

Production: **https://hackathon-kit-ten.vercel.app** · health: `/api/health` · runs: `/runs` · repo: https://github.com/Alaglon/hackathon-kit

## Working rules
1. **Speed and "it works" beat code quality.** Clean is nice, working is required.
2. **Explainable in under 2 minutes.** Boring, obvious solutions. No clever abstractions, no "for later".
3. **Real vs. mock is explicit**: `// MOCK: <what> (see MOCKS.md)` in code + visible `MOCK` badge in UI + row in `MOCKS.md`, in the same change.
4. **Main is always deployable.** `npm run check` before merging. Deploy early and often.
5. **Explain decisions in plain language** as you go and at the end of each task (what, data flow file → file, real vs mock).
6. **Before stopping any task:** update `HANDOFF.md` (done / half-done / next / gotchas, newest on top) and your task's status in `PLAN.md`.
7. **Stay in your area.** Don't edit files another task owns (see PLAN.md). Own branch or git worktree per task. Merge often. → docs/multi-agent.md
8. **Contracts in `types/`** (Zod). Frontend + backend import them, types via `z.infer`, routes validate in + out. → docs/contracts.md
9. **No paid AI in the app by default.** Prefer features where tested code does the work. If a feature uses `generateObject`, it runs as labeled MOCK unless the team decided to pay for a key. Output is always schema-validated, the LLM never does arithmetic shown as fact, and AI text shows `DISCLAIMER`. → docs/llm-patterns.md
10. **Money = integer minor units** (HUF forints, EUR cents), displayed via `formatMoney`. → docs/finance-data.md

## Stack
| Piece | Choice | Why |
|---|---|---|
| App | Next.js 16 App Router + TypeScript, API routes = backend | one codebase, one deploy. ⚠ Next 16 differs from older versions: check `node_modules/next/dist/docs/` |
| UI | shadcn/ui + Tailwind 4 (`components/ui/*`: button card input textarea label field table dialog tabs badge sonner skeleton chart separator) | add more: `npx shadcn@latest add <name>`. Forms = `field` + react-hook-form (`form` is deprecated) |
| Contracts | Zod 4 in `types/` | one definition, both sides |
| In-app AI | **Off by default: `LLM_MODE=mock`** (locally and on Vercel). `lib/llm.ts` returns schema-valid output labeled `MOCK`, no key, no cost | We build with AI on our own subscriptions; a deployed app can't use subscriptions, only paid API keys. Real in-app AI only if the team decides a feature needs it (Anthropic key with a hard spend limit, `ANTHROPIC_MODEL=claude-haiku-5-5`) |
| DB | Postgres: Neon if `DATABASE_URL`, else PGlite (local `.data/pglite`, in-memory on Vercel) | same SQL everywhere, zero local setup |
| Workflows | `lib/workflow/runner.ts` + `workflow_steps` table + `/runs` | fingerprints, step keys, resume |
| Host | Vercel | `npx vercel deploy --prod` |
| Tests | Vitest (`lib/**/*.test.ts`), scripts via tsx | |

## Commands
| | |
|---|---|
| `npm install && cp .env.example .env.local` | setup (no keys needed) |
| `npm run dev` | http://localhost:3000 |
| `npm test` | all tests (finance maths, CSV, categories, recurring, mocks, LLM retry, workflow resume) |
| `npm run check` | typecheck + tests + production build. **Run before every merge** |
| `npm run mock` | HU mock users/transactions → `mock-data/` |
| `npm run demo:resume` | kill -9 the demo workflow mid-step, rerun, prove it resumes |
| `npx vercel deploy --prod` | ship (→ docs/deploy.md) |

## Repo map
```
AGENTS.md  CLAUDE.md(@AGENTS.md)  README.md  PLAN.md  HANDOFF.md  MOCKS.md
types/            Zod contracts: api.ts (envelope, LlmMeta) · finance.ts · ask.ts · workflow.ts · <feature>.ts
app/page.tsx              starter: form → /api/ask → validated LLM output (replace on Friday)
app/runs/                 /runs page: workflow runs + steps (shadcn table) + demo buttons
app/api/ask               reference route: route(AskRequest, AskResponse, …) + generateObject
app/api/workflows/demo    runs/resumes the 3-step demo workflow
app/api/health, api/runs  deploy check · runs as JSON
components/ui/            shadcn components
lib/api.ts                route() (server validation) · fetchApi() (client validation)
lib/llm.ts                generateObject (structured → validate → retry → fallback), DISCLAIMER, FINANCE_SYSTEM_PROMPT
lib/db.ts                 query()/exec(): Neon or PGlite
lib/workflow/runner.ts    runWorkflow, fingerprints, step keys, listRuns   · demo.ts = reference workflow
lib/finance/              money · csv · categorize · recurring · math (+ tests)
lib/mock/                 HU users/transactions generator · fromSchema.ts (mock any Zod schema)
scripts/                  gen-mock · demo-workflow · workflow-kill-demo · show-steps
docs/                     domain knowledge + how-tos (plain markdown, read by every agent)
docs/roles/               kickoff-planner · builder · finance-checker · demo-prepper
.claude/                  Claude-only wrappers: skills/, agents/, commands/kickoff.md → all point into docs/
```

## Knowledge (read the one you need)
`docs/finance-data.md` CSV, categories, subscriptions, HUF/EUR · `docs/finance-math.md` tested maths · `docs/mock-data.md` · `docs/llm-patterns.md` · `docs/contracts.md` · `docs/workflow.md` · `docs/deploy.md` · `docs/demo-pitch.md` · `docs/multi-agent.md`

## Roles (same for every tool; Claude has them as subagents too)
| Role | When | Instructions |
|---|---|---|
| kickoff-planner | at the reveal: challenge → 3 ideas → pick → hour plan → PLAN.md tasks by area + first schemas | `docs/roles/kickoff-planner.md` (Claude: `/kickoff <text>`) |
| builder | every task in PLAN.md | `docs/roles/builder.md` |
| finance-checker | after money maths, financial prompts/claims, pitch numbers | `docs/roles/finance-checker.md` |
| demo-prepper | Sat night + Sun morning: verify prod end to end, write DEMO.md | `docs/roles/demo-prepper.md` |

Using Codex or Antigravity? They read this file automatically. Say "Act as docs/roles/<role>.md" to use a role. Setup notes: docs/multi-agent.md.

---
<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
