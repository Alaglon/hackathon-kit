# Hackathon Kit: AI Builders Hackathon Budapest (personal finance)

A prep repo that gets us from **challenge text → deployed working demo** as fast as possible.
There are **no product features here**, only:

- a deployed **starter shell** (Next.js + Tailwind + Claude, one working LLM call end to end)
- tested **finance helpers**: bank CSV parsing, categorization, subscription detection, HUF/EUR money handling, savings/loan/APR maths
- a **mock data generator** for realistic Hungarian users and transactions (always labeled mock)
- Claude Code **skills, agents and a `/kickoff` command** that turn the challenge into a plan and the plan into code

Rules we work by are in [CLAUDE.md](CLAUDE.md). Live: **https://hackathon-kit-ten.vercel.app**

---

## Friday in 5 minutes

```bash
git clone https://github.com/Alaglon/hackathon-kit.git && cd hackathon-kit
npm install                      # ~1 min
cp .env.example .env.local       # then paste ANTHROPIC_API_KEY into .env.local
npm run dev                      # http://localhost:3000 → click "Ask Claude" → you get an answer
npm test                         # finance + mock tests should all pass
```

Then at the reveal (18:45):

```text
claude
> /kickoff <paste the full challenge text>
```

You get `PLAN.md` with 3 scoped ideas, a pick, the "real loop", a mocks list and an hour-by-hour plan. Confirm the pick, then work task by task (Claude uses the `builder` agent). Deploy the ugly real loop by ~22:00.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server |
| `npm test` | All tests (Vitest) |
| `npm run mock` | Generate mock users and transactions → `mock-data/MOCK-*.json/csv` |
| `npm run check` | Typecheck + tests + production build. Run before every deploy |
| `npx vercel deploy --prod` | Deploy to production |

## Deploying (first time on a machine)

1. `npx vercel login`
2. `npx vercel link` → choose the existing `hackathon-kit` project
3. `npx vercel env pull .env.local` → gets the API key and other env vars from Vercel, so you don't need to paste them
4. `npm run check && npx vercel deploy --prod`
5. Open `<prod-url>/api/health`. It should show `"anthropicKeySet": true`.

New env var? `npx vercel env add NAME production`, then **redeploy** (env changes only apply to new deploys).
Need a database? Vercel → project → Storage → Neon → then `npx vercel env pull .env.local`.
Something broken? See [.claude/skills/deploy/SKILL.md](.claude/skills/deploy/SKILL.md) for the "when it breaks" checklist and rollback.

## What's where

| Path | |
|---|---|
| `app/` | Starter page + API routes (`/api/ask` = LLM call, `/api/health` = deploy check) |
| `lib/llm.ts` | `askClaude`, `askClaudeJson` (structured output), guardrail system prompt, disclaimer |
| `lib/finance/` | money, CSV, categorize, recurring, math (+ tests) |
| `lib/mock/` | synthetic data generator (+ tests) |
| `.claude/skills/` | finance-data · finance-math · mock-data · llm-patterns · deploy · demo-pitch |
| `.claude/agents/` | kickoff-planner · builder · finance-checker · demo-prepper |
| `.claude/commands/kickoff.md` | `/kickoff` |
| `PLAN.md`, `MOCKS.md` | Templates filled in on the day |

## Agents: when to use which

- **kickoff-planner**: at the reveal (via `/kickoff`).
- **builder**: every implementation task from PLAN.md.
- **finance-checker**: after touching money maths, prompts with financial claims, or pitch numbers.
- **demo-prepper**: Saturday night and Sunday morning. Verifies prod end to end and writes `DEMO.md`.
