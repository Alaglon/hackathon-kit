---
description: Paste the challenge text → plan 3 ideas, pick one, write PLAN.md + seed MOCKS.md
argument-hint: <paste the full challenge text>
---

The hackathon challenge was just revealed. Challenge text:

<challenge>
$ARGUMENTS
</challenge>

If the challenge text above is empty, ask the user to paste it and stop.

1. Use the **kickoff-planner** agent (Agent tool, subagent_type `kickoff-planner`). Pass it the full challenge text verbatim and ask for its complete output.
2. Write the result into `PLAN.md`, replacing the template but keeping its section headings where they fit. Put the raw challenge text at the bottom under "## Challenge (verbatim)".
3. Copy the mocks table into `MOCKS.md` (status 🟡 planned), keeping its format.
4. Show the user: the 3 ideas in one line each, the pick and why, the real loop, and the first 3 tasks. Ask them to confirm the pick (or choose another). Once they confirm, start task 1 with the **builder** agent, or directly if it's small.
