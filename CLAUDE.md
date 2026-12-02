# CLAUDE.md: hackathon kit (AI Builders Hackathon Budapest, personal finance)

40 hours, 2 people, Fri 20:00 → Sun 12:00. Judges want a **real, deployed, working** product.
Rule of the event: **ship the real loop, mock on purpose, say which is which.** Everything demoed is built after the reveal; this repo holds only tooling, scaffolding and domain knowledge.

## How we work
- **Speed and "it works" beat code quality.** Clean is nice, working is required.
- **Explainable in under 2 minutes.** Boring, obvious solutions. No clever abstractions, no "for later" layers. One file per thing until it hurts.
- **Real vs. mock is always explicit.** Every mocked piece has a `// MOCK: ... (see MOCKS.md)` comment, a visible `MOCK` badge in the UI, and a row in `MOCKS.md`, all in the same change.
- **Deploy early, deploy often.** `main` must always be deployable: run `npm run check` before pushing or deploying.
- **Explain decisions in plain language as you go**, so we understand our own app. After each task: what was built, how data flows file → file, what's real vs. mocked.
- Money: integer minor units (HUF forints, EUR cents), `formatMoney` for display. **The LLM never does arithmetic.** Tested code computes, the AI explains.
- AI output in the UI always shows `DISCLAIMER`. No confident personal financial advice.

## Stack (and why)
- **Next.js 16** (App Router, TypeScript) + **Tailwind**: one codebase for UI + API routes. ⚠ Next 16 differs from older versions: check `node_modules/next/dist/docs/` before using an unfamiliar API (see AGENTS.md).
- **Claude** via `@anthropic-ai/sdk`, all calls through `lib/llm.ts`. Model from `ANTHROPIC_MODEL` (default `claude-opus-5-5`, effort `low` for speed).
- **Postgres (Neon) only if persistence is needed**, plain SQL through `lib/db.ts` (no ORM). Not SQLite: Vercel's filesystem is read-only and resets.
- **Vercel** hosting. **Vitest** tests. **tsx** for scripts.

## Commands
| | |
|---|---|
| `npm install && cp .env.example .env.local` | setup (add `ANTHROPIC_API_KEY`) |
| `npm run dev` | local app at http://localhost:3000 |
| `npm test` | Vitest (finance maths, CSV, categorization, recurring, mock data) |
| `npm run mock` | generate mock users/transactions into `mock-data/` |
| `npm run check` | typecheck + tests + production build. Run before every deploy |
| `npx vercel deploy --prod` | ship to production (details: `.claude/skills/deploy`) |

Production URL: **https://hackathon-kit-ten.vercel.app** · health check: `/api/health`

## Repo map
```
app/page.tsx              starter UI: form → /api/ask → shows answer + disclaimer (replace on Friday)
app/api/ask/route.ts      reference "real loop" route: validates input, calls Claude, returns JSON
app/api/health/route.ts   deploy sanity check: key set? model? db? commit?
lib/llm.ts                askClaude (text), askClaudeJson (Zod structured output), getClient, FINANCE_SYSTEM_PROMPT, DISCLAIMER
lib/db.ts                 optional Neon Postgres: sql()`select ...`
lib/finance/types.ts      Transaction, Currency
lib/finance/money.ts      parseAmount, formatMoney, allocate, convert, totalsByCurrency
lib/finance/csv.ts        parseCsv, parseDate, guessMapping, csvToTransactions (HU + Revolut style)
lib/finance/categorize.ts keyword categorization (HU merchants), spendByCategory
lib/finance/recurring.ts  detectRecurring: subscriptions + regular bills
lib/finance/math.ts       savings, compound interest, loans, amortization, APR/THM, budgets
lib/mock/                 seeded synthetic HU users + transactions (isMock: true), toBankCsv
scripts/gen-mock.ts       `npm run mock`
.claude/skills/           finance-data, finance-math, mock-data, llm-patterns, deploy, demo-pitch
.claude/agents/           kickoff-planner, builder, finance-checker, demo-prepper
.claude/commands/kickoff  /kickoff <challenge text> → PLAN.md
PLAN.md · MOCKS.md        the plan and the honest list of what's fake
```

## Workflow on the day
1. `/kickoff <challenge text>` → PLAN.md (3 ideas, pick, real loop, hour plan). Confirm the pick.
2. Build the real loop **ugly, end to end**, deploy it by ~22:00 Friday. Then iterate.
3. Use the `builder` agent per task, `finance-checker` after money changes, `demo-prepper` Saturday night + Sunday morning.
4. Sunday 08:00 feature freeze. Rehearse the demo ×3.

@AGENTS.md
