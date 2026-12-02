# PLAN.md

> Template. At the reveal (~18:45 Fri) run `/kickoff <challenge text>` in Claude Code, or tell any agent:
> "Act as docs/roles/kickoff-planner.md with this challenge: …". It fills this file in.
> **Every agent updates only its own task row's Status** (and adds rows under "Discovered tasks").

## 1. Challenge in one sentence
_…_ · Judging criteria: _…_

## 2. Three ideas
| | Idea A | Idea B | Idea C |
|---|---|---|---|
| Pitch | | | |
| Target user | | | |
| Real loop | | | |
| Mocked | | | |
| Reuses from kit | | | |
| Risk | | | |
| Wow moment | | | |

## 3. Pick + why
_…_ **Not building:** _…_

## 4. Real loop
- **Input:**
- **Steps (REAL):**
- **Output on screen:**
- **Runs through the workflow runner?** yes/no (which steps)
- **Done test** (a judge can verify on the prod URL):

## 5. Contracts (first schemas)
| File | Schemas | Owner |
|---|---|---|
| `types/<feature>.ts` | `XRequest`, `XResponse`, `XLlmOutput` | |

## 6. Tasks
Status: `todo` · `doing` · `blocked` · `half-done` · `done`. Areas must not overlap in files.
| ID | Task | Area | Owner (person + tool) | Files owned | Depends on | Size | Status |
|---|---|---|---|---|---|---|---|
| T1 | Contracts for the real loop + stub routes (mockFromSchema) | contracts | A + Claude Code | `types/<feature>.ts`, `app/api/<feature>/*` (stub) | – | 0.5h | todo |
| T2 | | ui | B + Codex#1 | | T1 | | todo |
| T3 | | api | A + Codex#2 | | T1 | | todo |
| T4 | | ai | B + Antigravity | | T1 | | todo |

### Discovered tasks
| ID | Task | Area | Owner | Files | Status |
|---|---|---|---|---|---|

## 7. Hour-by-hour
| Time | Person A (+ agents) | Person B (+ agents) | Checkpoint |
|---|---|---|---|
| Fri 20:00–22:00 | | | Contracts merged · ugly real loop deployed to prod |
| Fri 22:00–02:00 | | | |
| Sat 02:00–08:00 | sleep (stagger?) | | |
| Sat 08:00–12:00 | | | **12:00: real loop works on prod, else cut scope** |
| Sat 12:00–18:00 | | | |
| Sat 18:00–24:00 | | | Demo path polished, mocks labeled |
| Sun 00:00–06:00 | sleep | | |
| Sun 06:00–08:00 | | | **08:00 feature freeze** |
| Sun 08:00–10:00 | | | DEMO.md, rehearse ×3, backup recording |
| Sun 10:00–12:00 | buffer + judging | | |

## 8. Cut list (drop in this order)
1.

## Challenge (verbatim)
_…_
