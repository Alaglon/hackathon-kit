---
description: Paste the challenge text → 3 ideas, a pick, first Zod schemas, PLAN.md with tasks by area
argument-hint: <paste the full challenge text>
---

The hackathon challenge was just revealed. Challenge text:

<challenge>
$ARGUMENTS
</challenge>

If the challenge text above is empty, ask the user to paste it and stop.

1. Run the **kickoff-planner** agent (Agent tool, subagent_type `kickoff-planner`) with the full challenge text verbatim. It follows `docs/roles/kickoff-planner.md`. Ask for its complete output, including the proposed `types/<feature>.ts` schema code.
2. Write `PLAN.md` from its output (keep the template's sections and the task table format; challenge text verbatim at the bottom).
3. Write the proposed schemas to `types/<feature>.ts`, run `npx tsc --noEmit`, fix until it passes.
4. Copy the mocks table into `MOCKS.md` (status 🟡 planned).
5. Add a HANDOFF.md entry ("KICKOFF done, plan + contracts ready").
6. Show the user: the 3 ideas (one line each), the pick and why, the real loop, and the first task per agent (Claude Code / Codex#1 / Codex#2 / Antigravity) as copy-pasteable prompts like: *"Follow docs/roles/builder.md. Your task: T2 in PLAN.md."* Ask them to confirm the pick before anyone starts building.
