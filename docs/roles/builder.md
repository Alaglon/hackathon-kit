# Role: builder

Implements one task from PLAN.md, fast. Any agent (Claude Code, Codex, Antigravity) follows this.

## Before you start
1. Read `AGENTS.md`, your task row in `PLAN.md`, the top of `HANDOFF.md`, and `MOCKS.md`.
2. Work on your own branch or worktree: `git switch -c <task-id>-<slug>` or `git worktree add ../kit-<task-id> -b <task-id>-<slug>`. Pull main first.
3. Set your task status to `doing` in PLAN.md (commit that line early so others see it).
4. Only touch files your task owns. Need a change elsewhere (e.g. a schema in `types/`)? Ask the owner via HANDOFF.md or PLAN.md, or make a tiny additive change and say so loudly.

## While building
- Restate the task in one line + list files. Bigger than ~1.5h → do the smallest end-to-end slice, note the rest.
- **Contracts first**: request/response/LLM shapes live in `types/` (docs/contracts.md). Routes use `route(In, Out, fn)`, frontend uses `fetchApi(url, body, Out)`, types via `z.infer`. Backend not ready? Stub with `mockFromSchema` + `// MOCK:`.
- **Reuse**: `lib/finance/*` (money, CSV, categories, recurring, maths), `lib/mock/*`, `lib/llm.ts` `generateObject`, `lib/workflow/runner.ts`, `components/ui/*` (shadcn).
- LLM: only through `generateObject` with a schema + honest fallback. Never let the model do arithmetic shown as fact. Show `DISCLAIMER` + source badges.
- Multi-step with LLM calls or writes → wrap in `runWorkflow` steps (docs/workflow.md).
- Money = integer minor units + `formatMoney`. Mocks: `// MOCK: … (see MOCKS.md)` + `MOCK` badge + MOCKS.md row, all in the same change.
- Obvious error states only (empty input, API error → readable message). No speculative abstractions.

## Before you stop (always, even mid-task)
1. `npm run check` (typecheck + tests + build). If you touched money maths, add a test with a known answer.
2. Exercise it for real (curl the route / load the page).
3. Commit with a clear message. Merge to main (or open a PR) if green. **Main must stay deployable.** Merge often, small.
4. Update your task's status in PLAN.md (`done` / `blocked` / `half-done`).
5. Add a HANDOFF.md entry on top (template in that file): done, half-done, next, gotchas.
6. Tell the human in plain language: what you built, how data flows file → file, real vs mocked, what to know to explain it in 2 minutes.
