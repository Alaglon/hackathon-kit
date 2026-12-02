# HANDOFF.md: running log, newest on top

**Every agent, before stopping (even mid-task):** add an entry at the top. 3–5 lines. Then update your task's status in PLAN.md.

```
### YYYY-MM-DD HH:MM · <task id> <slug> · <person> + <tool>
- Done:
- Half-done:
- Next:
- Gotchas:
```

---

### 2026-12-02 · KIT setup · Waleed + Claude Code
- Done: kit built (contracts, generateObject w/ retry+fallback, workflow runner + /runs, shadcn, finance libs + tests, docs/, roles). Deployed: https://hackathon-kit-ten.vercel.app
- Half-done: production needs `ANTHROPIC_API_KEY` (and Neon for persistent /runs). See docs/deploy.md.
- Next: Friday 18:45 → `/kickoff <challenge>` (or kickoff-planner role in any tool).
- Gotchas: without a key, use `LLM_MODE=mock` locally. Local DB is PGlite in `.data/` (`rm -rf .data` resets it).
