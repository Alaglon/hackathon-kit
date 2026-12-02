---
name: finance-math
description: Tested helpers for budgeting, savings goals, compound interest, inflation, loan payments, amortization and APR/THM. Use for ANY money calculation instead of writing new maths inline or asking the LLM to compute.
---

# finance-math

All in `lib/finance/math.ts`, covered by `lib/finance/math.test.ts` (`npm test`).

## Conventions (say these if a judge asks)
- Money in/out: integer minor units. Rounded **once**, at the end.
- Rates: yearly decimals (`0.05` = 5%). Monthly compounding. Payments and contributions at the **end** of each month.
- **The LLM never does the arithmetic.** Compute with these functions, then give Claude the numbers to explain.

## Cheat sheet
| Question | Function |
|---|---|
| "How much will I have?" | `futureValue({ initial, monthlyContribution, annualRate, months })` |
| Textbook compound interest | `compoundInterest(principal, annualRate, years, compoundsPerYear)` |
| "How much per month to reach X by date?" | `requiredMonthlySaving({ target, current, annualRate, months })` (rounded UP) |
| "When will I reach X?" | `monthsToGoal({ target, current, monthlyContribution, annualRate })` → number or `null` |
| Nominal → effective rate | `effectiveAnnualRate(0.12)` → 0.1268 |
| After inflation | `realRate(nominal, inflation)` (Fisher, not subtraction) |
| Loan instalment | `monthlyPayment(principal, annualRate, months)` |
| Payment table | `amortizationSchedule(principal, annualRate, months)` (ends at exactly 0) |
| Total interest | `totalInterest(principal, annualRate, months)` |
| APR / THM incl. fees | `apr({ principal, monthlyPayment, months, upfrontFees, monthlyFee })` (EU method, bisection) |
| 50/30/20 split | `fiftyThirtyTwenty(netIncome)` (sums exactly) |
| Savings rate | `savingsRate(income, spending)` |
| Budget vs actual | `budgetVsActual(budgets, categorizedTransactions)` |
| Split an amount fairly | `allocate(minor, ratios)` in `money.ts` |

## Adding a new formula
1. Write the function in `math.ts` with a one-line comment on the formula and its assumptions.
2. Add a test with a **known answer from an independent source** (textbook, bank calculator, hand calculation in the test comment). "It returns what it returns" is not a test.
3. Test the edges: 0% rate, 0 months, already-reached goal, negative numbers.
4. `npm test`. Then ask the `finance-checker` agent to review.

## Common traps
- Annual vs monthly rate mix-ups (divide by 12 once, in one place).
- Rounding every step of a long loop drifts; round at the end (amortization is the exception, because banks round monthly interest).
- Showing "8% return" without saying it's an assumption. Label every assumed rate in the UI.
- Percentages: store `0.05`, display `5%`. Never store `5`.
- Hungarian context: inflation was ~17% in 2023 and single digits since. Never hard-code "current" rates; take them as user input or mark them as mocks.
