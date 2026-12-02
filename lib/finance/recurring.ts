// Recurring payments / subscription detection.
// Idea: group by a cleaned-up merchant name, then check the gaps between dates are regular
// and the amounts are stable. No ML, easy to explain.
import { normalize } from "./csv";
import type { Currency, Transaction } from "./types";

export type Cadence = "weekly" | "monthly" | "quarterly" | "yearly";

export type RecurringPayment = {
  merchant: string;
  cadence: Cadence;
  typicalAmount: number; // median, minor units (negative = outgoing)
  currency: Currency;
  occurrences: number;
  lastDate: string;
  nextExpectedDate: string;
  fixedAmount: boolean; // same amount every time → likely a subscription
  monthlyCost: number; // normalized to per-month, minor units (positive)
};

const CADENCES: { cadence: Cadence; days: number; tolerance: number; perMonth: number }[] = [
  { cadence: "weekly", days: 7, tolerance: 2, perMonth: 52 / 12 },
  { cadence: "monthly", days: 30.4, tolerance: 5, perMonth: 1 },
  { cadence: "quarterly", days: 91, tolerance: 10, perMonth: 1 / 3 },
  { cadence: "yearly", days: 365, tolerance: 15, perMonth: 1 / 12 },
];

/** "NETFLIX.COM 4521*1234 2024.03.05" → "netflix.com" ; strips card numbers, dates, refs. */
export function merchantKey(t: Pick<Transaction, "description" | "counterparty">): string {
  return normalize(t.counterparty || t.description)
    .replace(/\d{4}[.\-/]\d{2}[.\-/]\d{2}\.?/g, " ")
    .replace(/[*#]?\d[\d*#\-/]{2,}/g, " ")
    .replace(/\b(pos|vasarlas|card|kartya|purchase|terheles)\b/g, " ")
    .replace(/[^a-z0-9.& ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const dayNumber = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;
export const addDays = (iso: string, days: number) =>
  new Date((dayNumber(iso) + days) * 86_400_000).toISOString().slice(0, 10);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export function detectRecurring(
  transactions: Transaction[],
  opts: { minOccurrences?: number; amountTolerance?: number } = {},
): RecurringPayment[] {
  const minOcc = opts.minOccurrences ?? 3;
  const amountTol = opts.amountTolerance ?? 0.15; // utilities vary; ±15% of median still counts

  const groups = new Map<string, Transaction[]>();
  for (const t of transactions) {
    const key = `${merchantKey(t)}|${t.currency}|${t.amount < 0 ? "out" : "in"}`;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }

  const found: RecurringPayment[] = [];
  for (const [key, txs] of groups) {
    if (txs.length < minOcc) continue;
    const sorted = [...txs].sort((a, b) => a.date.localeCompare(b.date));
    const gaps = sorted.slice(1).map((t, i) => dayNumber(t.date) - dayNumber(sorted[i].date));
    const gap = median(gaps);
    const c = CADENCES.find((c) => Math.abs(gap - c.days) <= c.tolerance);
    if (!c || !gaps.every((g) => Math.abs(g - c.days) <= c.tolerance)) continue;

    const amounts = sorted.map((t) => t.amount);
    const typical = Math.round(median(amounts));
    if (!amounts.every((a) => Math.abs(a - typical) <= Math.abs(typical) * amountTol)) continue;

    const last = sorted[sorted.length - 1];
    found.push({
      merchant: key.split("|")[0],
      cadence: c.cadence,
      typicalAmount: typical,
      currency: last.currency,
      occurrences: sorted.length,
      lastDate: last.date,
      nextExpectedDate: addDays(last.date, Math.round(c.days)),
      fixedAmount: amounts.every((a) => a === amounts[0]),
      monthlyCost: Math.round(Math.abs(typical) * c.perMonth),
    });
  }
  return found.sort((a, b) => b.monthlyCost - a.monthlyCost);
}
