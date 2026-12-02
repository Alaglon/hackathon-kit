import { describe, expect, it } from "vitest";
import {
  amortizationSchedule, apr, budgetVsActual, compoundInterest, effectiveAnnualRate, fiftyThirtyTwenty,
  futureValue, monthlyPayment, monthsToGoal, realRate, requiredMonthlySaving, savingsRate, totalInterest,
} from "./math";

describe("savings & growth", () => {
  it("compound interest: 1000 at 5% yearly for 10y = 1628.89 (textbook)", () => {
    expect(compoundInterest(100_000, 0.05, 10, 1)).toBe(162_889); // EUR cents
  });
  it("future value of 100 EUR at 12%/yr monthly for 12 months = 112.68", () => {
    expect(futureValue({ initial: 10_000, annualRate: 0.12, months: 12 })).toBe(11_268);
  });
  it("future value of contributions only: 100/month at 0% for 12 = 1200", () => {
    expect(futureValue({ initial: 0, monthlyContribution: 100, annualRate: 0, months: 12 })).toBe(1200);
  });
  it("future value annuity: 50 000 Ft/month at 6% for 12 months = 616 778 Ft", () => {
    // 50000 * ((1.005^12 - 1) / 0.005) = 616 778.12
    expect(futureValue({ initial: 0, monthlyContribution: 50_000, annualRate: 0.06, months: 12 })).toBe(616_778);
  });
  it("required monthly saving at 0% is a simple division", () => {
    expect(requiredMonthlySaving({ target: 1_200_000, annualRate: 0, months: 12 })).toBe(100_000);
  });
  it("required monthly saving with interest actually reaches the target (rounded up)", () => {
    const c = requiredMonthlySaving({ target: 1_200_000, annualRate: 0.12, months: 12 });
    expect(c).toBe(94_619); // 12000 / (1.01^12 - 1) = 94 618.4 → ceil
    expect(futureValue({ initial: 0, monthlyContribution: c, annualRate: 0.12, months: 12 })).toBeGreaterThanOrEqual(1_200_000);
    expect(futureValue({ initial: 0, monthlyContribution: c - 1, annualRate: 0.12, months: 12 })).toBeLessThan(1_200_000);
  });
  it("required saving is 0 when already there", () => {
    expect(requiredMonthlySaving({ target: 100, current: 200, annualRate: 0.05, months: 6 })).toBe(0);
  });
  it("months to goal", () => {
    expect(monthsToGoal({ target: 1_000_000, monthlyContribution: 100_000, annualRate: 0 })).toBe(10);
    expect(monthsToGoal({ target: 1_000_000, current: 1_000_000, monthlyContribution: 0, annualRate: 0 })).toBe(0);
    expect(monthsToGoal({ target: 1_000_000, monthlyContribution: 0, annualRate: 0 })).toBeNull();
  });
  it("effective annual rate: 12% monthly → 12.6825%", () => {
    expect(effectiveAnnualRate(0.12)).toBeCloseTo(0.126825, 6);
  });
  it("real rate uses Fisher, not subtraction", () => {
    expect(realRate(0.08, 0.05)).toBeCloseTo(0.028571, 6);
  });
});

describe("loans", () => {
  it("annuity payment: 100 000 at 12% over 12 months = 8 884.88 (textbook)", () => {
    expect(monthlyPayment(10_000_000, 0.12, 12)).toBe(888_488); // in cents
  });
  it("annuity payment: 10M Ft at 6% over 20 years = 71 643 Ft", () => {
    expect(monthlyPayment(10_000_000, 0.06, 240)).toBe(71_643);
  });
  it("0% loan divides evenly", () => {
    expect(monthlyPayment(1_200_000, 0, 12)).toBe(100_000);
  });
  it("amortization: principal parts sum to principal, balance ends at 0, interest decreases", () => {
    const rows = amortizationSchedule(1_000_000, 0.12, 12);
    expect(rows).toHaveLength(12);
    expect(rows.reduce((s, r) => s + r.principal, 0)).toBe(1_000_000);
    expect(rows.at(-1)!.balance).toBe(0);
    expect(rows[0].interest).toBe(10_000);
    expect(rows[1].interest).toBeLessThan(rows[0].interest);
    for (const r of rows) expect(Number.isInteger(r.payment) && Number.isInteger(r.interest)).toBe(true);
  });
  it("total interest = payments − principal (within rounding of last month)", () => {
    const ti = totalInterest(1_000_000, 0.12, 12);
    expect(Math.abs(ti - (88_849 * 12 - 1_000_000))).toBeLessThanOrEqual(12);
  });
  it("APR with no fees equals the effective annual rate", () => {
    const pay = monthlyPayment(1_000_000, 0.12, 12);
    expect(apr({ principal: 1_000_000, monthlyPayment: pay, months: 12 })).toBeCloseTo(0.1268, 3);
  });
  it("APR with fees is higher than without", () => {
    const pay = monthlyPayment(1_000_000, 0.12, 12);
    const withFee = apr({ principal: 1_000_000, monthlyPayment: pay, months: 12, upfrontFees: 20_000 });
    expect(withFee).toBeGreaterThan(0.16);
    expect(withFee).toBeLessThan(0.18);
  });
  it("APR of an interest-free loan with no fees is 0", () => {
    expect(apr({ principal: 1_200, monthlyPayment: 100, months: 12 })).toBeCloseTo(0, 6);
  });
});

describe("budgeting", () => {
  it("50/30/20 sums exactly", () => {
    const b = fiftyThirtyTwenty(456_789);
    expect(b.needs + b.wants + b.savings).toBe(456_789);
    // largest remainder: the .8 and .7 fractions win the 2 leftover forints
    expect(b).toEqual({ needs: 228_394, wants: 137_037, savings: 91_358 });
  });
  it("savings rate", () => {
    expect(savingsRate(500_000, 400_000)).toBeCloseTo(0.2);
    expect(savingsRate(0, 100)).toBe(0);
  });
  it("budget vs actual counts only spending", () => {
    const lines = budgetVsActual({ Groceries: 100_000 }, [
      { id: "1", date: "2025-01-02", amount: -30_000, currency: "HUF", description: "Lidl", category: "Groceries" },
      { id: "2", date: "2025-01-03", amount: -45_000, currency: "HUF", description: "Spar", category: "Groceries" },
      { id: "3", date: "2025-01-04", amount: 5_000, currency: "HUF", description: "refund", category: "Groceries" },
    ]);
    expect(lines[0]).toEqual({ category: "Groceries", budget: 100_000, spent: 75_000, remaining: 25_000, usedPct: 75 });
  });
});
