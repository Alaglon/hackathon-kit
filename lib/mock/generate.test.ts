import { describe, expect, it } from "vitest";
import { categorizeAll } from "../finance/categorize";
import { csvToTransactions } from "../finance/csv";
import { detectRecurring } from "../finance/recurring";
import { generateDataset, generateTransactions, generateUser, toBankCsv } from "./generate";

describe("mock data", () => {
  const user = generateUser(42);
  const txs = generateTransactions(user, { months: 6, endMonth: "2025-10" });

  it("is deterministic", () => {
    expect(generateTransactions(generateUser(42), { months: 6, endMonth: "2025-10" })).toEqual(txs);
  });
  it("labels everything as mock", () => {
    expect(user.isMock).toBe(true);
    expect(txs.every((t) => t.isMock && t.id.startsWith("mock_"))).toBe(true);
  });
  it("uses integer amounts and covers the requested months", () => {
    expect(txs.every((t) => Number.isInteger(t.amount))).toBe(true);
    expect(txs[0].date >= "2025-05-01" && txs.at(-1)!.date <= "2025-10-31").toBe(true);
    expect(txs.filter((t) => t.amount > 0)).toHaveLength(6); // one salary per month
  });
  it("produces recognizable categories and detectable subscriptions", () => {
    const cats = new Set(categorizeAll(txs).map((t) => t.category));
    for (const c of ["Income", "Groceries", "Utilities", "Subscriptions", "Transport"]) expect(cats).toContain(c);
    const recurring = detectRecurring(txs).map((r) => r.merchant);
    expect(recurring).toContain("telekom mobil");
  });
  it("round-trips through the bank CSV parser", () => {
    const { transactions, errors } = csvToTransactions(toBankCsv(txs));
    expect(errors).toEqual([]);
    expect(transactions.map((t) => [t.date, t.amount, t.currency])).toEqual(txs.map((t) => [t.date, t.amount, t.currency]));
  });
  it("dataset carries a mock notice", () => {
    expect(generateDataset({ users: 2, endMonth: "2025-10" })._notice).toMatch(/MOCK/);
  });
});
