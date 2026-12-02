// Finance maths. Conventions (say these out loud in the demo if asked):
// - Money in, money out: integer MINOR units (HUF forints, EUR cents). Rounded ONCE at the end.
// - Rates: decimals per YEAR. 5% = 0.05.
// - Monthly compounding everywhere unless stated (that's how HU/EU savings + loans are quoted).
// - Contributions/payments happen at the END of each month.
import { allocate } from "./money";
import type { Transaction } from "./types";

const monthly = (annualRate: number) => annualRate / 12;

// ---------- Savings & growth ----------

/** Future value with monthly compounding + optional monthly contribution. */
export function futureValue(p: { initial: number; monthlyContribution?: number; annualRate: number; months: number }): number {
  const r = monthly(p.annualRate);
  const c = p.monthlyContribution ?? 0;
  const growth = (1 + r) ** p.months;
  const fromContrib = r === 0 ? c * p.months : (c * (growth - 1)) / r;
  return Math.round(p.initial * growth + fromContrib);
}

/** Classic compound interest with any compounding frequency: P(1 + r/n)^(n·t). */
export function compoundInterest(principal: number, annualRate: number, years: number, compoundsPerYear = 12): number {
  return Math.round(principal * (1 + annualRate / compoundsPerYear) ** (compoundsPerYear * years));
}

/** Monthly saving needed to reach `target` in `months`. Rounded UP so you actually get there. */
export function requiredMonthlySaving(p: { target: number; current?: number; annualRate: number; months: number }): number {
  if (p.months <= 0) throw new Error("months must be > 0");
  const r = monthly(p.annualRate);
  const growth = (1 + r) ** p.months;
  const gap = p.target - (p.current ?? 0) * growth;
  if (gap <= 0) return 0;
  return Math.ceil(r === 0 ? gap / p.months : (gap * r) / (growth - 1));
}

/** Months until the goal is reached, or null if not within 100 years. */
export function monthsToGoal(p: { target: number; current?: number; monthlyContribution: number; annualRate: number }): number | null {
  const r = monthly(p.annualRate);
  let balance = p.current ?? 0;
  for (let m = 0; m <= 1200; m++) {
    if (balance >= p.target) return m;
    balance = balance * (1 + r) + p.monthlyContribution;
  }
  return null;
}

/** Nominal → effective annual rate. 12% compounded monthly → 0.126825… */
export function effectiveAnnualRate(nominalAnnualRate: number, compoundsPerYear = 12): number {
  return (1 + nominalAnnualRate / compoundsPerYear) ** compoundsPerYear - 1;
}

/** Return after inflation (Fisher). 8% interest with 5% inflation ≈ 2.86% real, not 3%. */
export function realRate(nominalRate: number, inflationRate: number): number {
  return (1 + nominalRate) / (1 + inflationRate) - 1;
}

// ---------- Loans ----------

/** Annuity (equal monthly instalment) payment. Rounded to the minor unit. */
export function monthlyPayment(principal: number, annualRate: number, months: number): number {
  if (months <= 0) throw new Error("months must be > 0");
  const r = monthly(annualRate);
  if (r === 0) return Math.round(principal / months);
  return Math.round((principal * r) / (1 - (1 + r) ** -months));
}

export type AmortizationRow = { month: number; payment: number; interest: number; principal: number; balance: number };

/** Full schedule. Interest rounded each month; last payment absorbs rounding so balance ends at exactly 0. */
export function amortizationSchedule(principal: number, annualRate: number, months: number): AmortizationRow[] {
  const r = monthly(annualRate);
  const payment = monthlyPayment(principal, annualRate, months);
  const rows: AmortizationRow[] = [];
  let balance = principal;
  for (let month = 1; month <= months; month++) {
    const interest = Math.round(balance * r);
    const isLast = month === months;
    const principalPart = isLast ? balance : Math.min(payment - interest, balance);
    balance -= principalPart;
    rows.push({ month, payment: principalPart + interest, interest, principal: principalPart, balance });
  }
  return rows;
}

export function totalInterest(principal: number, annualRate: number, months: number): number {
  return amortizationSchedule(principal, annualRate, months).reduce((s, r) => s + r.interest, 0);
}

/**
 * APR / THM (Hungarian "teljes hiteldíj mutató"), EU Consumer Credit Directive method:
 * the annual rate X where  amountReceived = Σ payment / (1+X)^(k/12).
 * Fees paid upfront reduce what you actually receive, which is why THM > interest rate.
 * Solved by bisection (boring, always converges). Returns a decimal (0.1268 = 12.68%).
 */
export function apr(p: { principal: number; monthlyPayment: number; months: number; upfrontFees?: number; monthlyFee?: number }): number {
  const received = p.principal - (p.upfrontFees ?? 0);
  const pay = p.monthlyPayment + (p.monthlyFee ?? 0);
  const pv = (x: number) => {
    let s = 0;
    for (let k = 1; k <= p.months; k++) s += pay / (1 + x) ** (k / 12);
    return s;
  };
  if (pv(0) < received) throw new Error("Payments don't even repay the amount received");
  let lo = 0;
  let hi = 10; // 1000% APR upper bound
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (pv(mid) > received) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ---------- Budgeting ----------

/** 50/30/20 rule on net income. Sums exactly to income. */
export function fiftyThirtyTwenty(netIncome: number): { needs: number; wants: number; savings: number } {
  const [needs, wants, savings] = allocate(netIncome, [50, 30, 20]);
  return { needs, wants, savings };
}

/** Share of income not spent. 0.15 = 15%. */
export function savingsRate(income: number, spending: number): number {
  if (income <= 0) return 0;
  return (income - spending) / income;
}

export type BudgetLine = { category: string; budget: number; spent: number; remaining: number; usedPct: number };

/** Budget vs actual. `budgets` and output in minor units (positive). Only outgoing transactions count. */
export function budgetVsActual(budgets: Record<string, number>, transactions: Transaction[]): BudgetLine[] {
  const spent: Record<string, number> = {};
  for (const t of transactions) {
    if (t.amount < 0 && t.category) spent[t.category] = (spent[t.category] ?? 0) - t.amount;
  }
  return Object.entries(budgets).map(([category, budget]) => {
    const s = spent[category] ?? 0;
    return { category, budget, spent: s, remaining: budget - s, usedPct: budget > 0 ? Math.round((s / budget) * 100) : 0 };
  });
}
