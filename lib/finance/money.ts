// Money = integers in MINOR units. Never floats.
//   HUF → whole forints (fillér aren't used in practice; bank exports show 0 decimals or ",00")
//   EUR → cents
// So 12 500 Ft is 12500, and €12.50 is 1250.
import type { Currency } from "./types";

export const MINOR_DIGITS: Record<Currency, number> = { HUF: 0, EUR: 2 };

/**
 * Parse a bank-export amount string into integer minor units.
 * Handles "1 234,56" / "1.234,56" / "1,234.56" / "-12 500 Ft" / "€12.50" / "(45,00)" / "12500-" / NBSP spaces.
 * Rule for a single separator: followed by exactly 3 digits = thousands separator, otherwise decimal.
 * Extra decimals (e.g. HUF "1 234,50") are rounded half away from zero.
 */
export function parseAmount(raw: string, currency: Currency): number {
  let s = raw.trim();
  if (!s) throw new Error(`Empty amount`);
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  s = s.replace(/[\s  ']/g, "").replace(/[^\d.,+-]/g, "");
  if (s.endsWith("-")) { negative = true; s = s.slice(0, -1); }
  if (s.startsWith("-")) { negative = true; s = s.slice(1); }
  if (s.startsWith("+")) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s)) throw new Error(`Can't parse amount: "${raw}"`);

  let intPart = s;
  let frac = "";
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma !== -1 && lastDot !== -1) {
    const dec = Math.max(lastComma, lastDot);
    intPart = s.slice(0, dec);
    frac = s.slice(dec + 1);
  } else if (lastComma !== -1 || lastDot !== -1) {
    const sep = lastComma !== -1 ? "," : ".";
    const parts = s.split(sep);
    const isThousands = parts.length > 2 || parts[1].length === 3;
    if (!isThousands) { intPart = parts[0]; frac = parts[1]; }
  }
  intPart = intPart.replace(/[.,]/g, "") || "0";
  if (!/^\d+$/.test(intPart) || !/^\d*$/.test(frac)) throw new Error(`Can't parse amount: "${raw}"`);

  const digits = MINOR_DIGITS[currency];
  const kept = (frac + "0".repeat(digits)).slice(0, digits);
  let minor = Number(intPart + kept);
  const roundDigit = frac.length > digits ? Number(frac[digits]) : 0;
  if (roundDigit >= 5) minor += 1;
  return negative && minor !== 0 ? -minor : minor;
}

/** Display: formatMoney(125000, "HUF") → "125 000 Ft", formatMoney(1250, "EUR") → "12,50 €" (hu-HU). */
export function formatMoney(minor: number, currency: Currency, locale = "hu-HU"): string {
  const digits = MINOR_DIGITS[currency];
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(minor / 10 ** digits);
}

/** Major units → minor, for typed-in constants: toMinor(12.5, "EUR") → 1250. */
export function toMinor(major: number, currency: Currency): number {
  return Math.round(major * 10 ** MINOR_DIGITS[currency]);
}

export function sum(amounts: number[]): number {
  return amounts.reduce((a, b) => a + b, 0);
}

/** Percentage of an amount, rounded to the minor unit. percentOf(10000, 27) → 2700 (27% ÁFA). */
export function percentOf(minor: number, percent: number): number {
  return Math.round((minor * percent) / 100);
}

/**
 * Split an amount by ratios without losing or inventing a single unit (largest remainder method).
 * allocate(100, [1, 1, 1]) → [34, 33, 33]
 */
export function allocate(minor: number, ratios: number[]): number[] {
  const total = ratios.reduce((a, b) => a + b, 0);
  if (total <= 0) throw new Error("Ratios must sum to > 0");
  const sign = minor < 0 ? -1 : 1;
  const abs = Math.abs(minor);
  const raw = ratios.map((r) => (abs * r) / total);
  const result = raw.map(Math.floor);
  let leftover = abs - sum(result);
  const order = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; leftover > 0; k++, leftover--) result[order[k % order.length][1]] += 1;
  return result.map((v) => v * sign);
}

/**
 * Convert between currencies. `rate` = units of `to` per 1 unit of `from` (e.g. EUR→HUF 395.2).
 * Rounds once, at the end. Always show the rate + date you used in the UI (mock it if not live!).
 */
export function convert(minor: number, from: Currency, to: Currency, rate: number): number {
  if (from === to) return minor;
  return Math.round(minor * rate * 10 ** (MINOR_DIGITS[to] - MINOR_DIGITS[from]));
}

/** Group-and-sum per currency. Never add HUF and EUR together without convert(). */
export function totalsByCurrency(items: { amount: number; currency: Currency }[]): Partial<Record<Currency, number>> {
  const out: Partial<Record<Currency, number>> = {};
  for (const t of items) out[t.currency] = (out[t.currency] ?? 0) + t.amount;
  return out;
}
