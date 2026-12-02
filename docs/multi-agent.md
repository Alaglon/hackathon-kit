# multi-agent: many agents, one repo, no collisions

We run Claude Code, two Codex accounts and Antigravity at the same time. Any agent must be able to pick up where another stopped.

## Sources of truth
| File | What | Who updates |
|---|---|---|
| `AGENTS.md` | rules, stack, repo map, roles | rarely; humans |
| `PLAN.md` | task table: ID, area, owner (person + tool), files, status | every agent: own row only |
| `HANDOFF.md` | running log, newest on top, 3–5 lines/entry | every agent, before stopping |
| `MOCKS.md` | what's fake | whoever adds or removes a mock |
| `docs/*.md` | domain knowledge + how-tos | anyone, additive |
| `types/*.ts` | contracts | the owner listed in PLAN.md |

## Tool setup (one-time, 1 minute each)
- **Claude Code**: reads `CLAUDE.md`, which imports `@AGENTS.md`. Has `/kickoff`, agents in `.claude/agents/`, skills in `.claude/skills/`. All of them are thin pointers to `docs/`.
- **Codex** (CLI / IDE / cloud): reads `AGENTS.md` automatically. For a role, say: *"Follow docs/roles/builder.md. Task: T3 in PLAN.md."*
- **Antigravity**: loads `AGENTS.md` from the workspace root automatically ([docs](https://antigravity.google/docs/rules)). Open the repo (or your worktree) as the workspace. If an older version doesn't pick it up: Customizations → Rules → **+ Workspace** → add a rule with `Always read and follow AGENTS.md at the repo root before doing anything.` (saved under `.agents/rules/`).
- Any other tool: paste *"Read AGENTS.md first and follow it."*

## Branches and worktrees
- Main is always deployable. One branch per task: `<task-id>-<slug>`.
- Parallel agents on one laptop: one **worktree** each, so they don't fight over the working copy:
  ```bash
  git worktree add ../kit-T3 -b T3-insights-api   # then open ../kit-T3 in that agent
  cd ../kit-T3 && npm install && cp ../hackathon-kit/.env.local .   # node_modules + env aren't shared
  git worktree remove ../kit-T3                    # when merged
  ```
  Each worktree gets its own local PGlite DB (`.data/`), which is fine. Use different dev ports: `npm run dev -- -p 3001`.
- Merge often: rebase on main (`git pull --rebase origin main`), `npm run check`, merge or push. Small and frequent beats big and late.
- Conflicts in PLAN.md / HANDOFF.md: keep both sides (they're logs).

## Ownership
- Areas are disjoint file sets (PLAN.md "Files" column). Don't edit files another task owns. Leave a note in HANDOFF.md instead.
- Shared hot spots: `types/` (contracts owner), `app/layout.tsx` + `package.json` (ask first, keep changes tiny), `AGENTS.md` (humans).

## Handoff template (top of HANDOFF.md)
```
### 2025-xx-xx 23:40 · T3 insights-api · Person A + Codex#1
- Done: POST /api/insights returns InsightsResponse (real LLM, validated).
- Half-done: prompt ignores EUR transactions.
- Next: filter to HUF or convert (lib/finance/money.ts convert).
- Gotchas: needs ANTHROPIC_API_KEY; LLM_MODE=mock for UI work.
```
