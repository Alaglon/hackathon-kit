# demo-pitch

Inputs: `PLAN.md` (problem, user, real loop), `MOCKS.md` (what's faked), the **prod URL**, and `git log --oneline` (what actually got built). Output: `DEMO.md` in the repo root.

## Rules
- Demo the **real loop live on the prod URL**. Slides only for the problem (≤20 s) and real-vs-mock (≤20 s).
- One user, one story, one path. No feature tours.
- Every claim on screen must be true. If something is mocked, say so before a judge asks.
- Have a backup: a screen recording of the full path, and mock data that loads in one click.

## 3-minute script template (write it into DEMO.md)
```
0:00–0:20  HOOK. One sentence problem + who has it. ("Anna earns 450k Ft and doesn't know where 120k goes each month.")
0:20–0:35  WHAT WE BUILT. One sentence. ("Upload your bank CSV, get your subscriptions and a savings plan in 10 seconds.")
0:35–2:05  LIVE DEMO on prod URL. 3–4 beats, each = action → visible result → why it matters.
           Beat 1: <action> → <result>
           Beat 2: <the AI moment> (point at the disclaimer + "numbers from tested code")
           Beat 3: <the payoff screen>
2:05–2:30  REAL vs MOCK slide. Read it out quickly and honestly.
2:30–2:50  HOW. Stack in one line + the 1 technical thing we're proud of (e.g. /runs trust view: fingerprints + resume).
2:50–3:00  ASK / NEXT. What we'd build next with 2 more weeks. Thank you.
```
Write the exact words for each beat (speakable, short sentences) and the exact clicks and inputs. Time it out loud. ~130 words per minute means ~390 words total.

## Real vs. mock slide (generate from MOCKS.md)
| Part | Status | Notes |
|---|---|---|
| CSV upload → parse → categorize | ✅ Real | Works with any HU bank CSV export |
| AI explanation | ✅ Real | Claude, live call, with disclaimer |
| Bank connection (PSD2) | 🟡 Mocked | Synthetic transactions, labeled MOCK |
| Exchange rate | 🟡 Mocked | Fixed rate from <date> |
| User accounts | ⛔ Not built | Single demo user |
Footer: *"Everything marked Real works on the live URL right now."*

## Likely judge questions (prepare 1-line answers)
- What's real and what's mocked? (point at the slide)
- How do you know the numbers are right? (tested `lib/finance/math.ts`, N tests)
- What stops the AI giving bad financial advice? (guardrail prompt + every output validated against a Zod schema, retried once, typed fallback + disclaimer + numbers from code)
- What if something crashes halfway? (show /runs: fingerprinted runs, completed steps reused, resumes from the failed step, so no double LLM bills or double writes)
- What would it take to make the mocked parts real? (e.g. PSD2 aggregator API, a few days)
- Who pays for this?
