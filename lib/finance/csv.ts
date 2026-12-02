// Bank CSV → Transaction[]. Works for OTP / K&H / Erste / Revolut / Wise style exports
// as long as you tell it (or it guesses) which column is which.
import { parseAmount } from "./money";
import type { Currency, Transaction } from "./types";

/** Minimal RFC-4180 parser: quotes, "" escapes, CRLF, BOM, auto-detected , ; or tab. */
export function parseCsv(text: string, delimiter?: string): string[][] {
  text = text.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const delim =
    delimiter ??
    [";", ",", "\t"].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === delim) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) rows.push(row);
  return rows;
}

/** "2024.03.15." / "2024-03-15 10:22" / "15.03.2024" / "15/03/2024" / "2024/03/15" → "2024-03-15" */
export function parseDate(raw: string): string {
  const s = raw.trim();
  let m = s.match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})/); // day-first (European). US m/d/y is NOT supported.
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  throw new Error(`Can't parse date: "${raw}"`);
}

export type ColumnMapping = {
  date: string;
  description: string;
  amount?: string; // signed amount column, OR:
  debit?: string; // money-out column (positive numbers)
  credit?: string; // money-in column
  currency?: string;
  counterparty?: string;
};

// Header names seen in HU + EN bank exports (accents stripped, lowercased).
const HEADER_HINTS: Record<keyof ColumnMapping, string[]> = {
  date: ["konyvelés datuma", "konyveles datuma", "tranzakcio datuma", "erteknap", "datum", "completed date", "started date", "date", "booking date"],
  description: ["kozlemeny", "megjegyzes", "tranzakcio leirasa", "leiras", "description", "details", "reference"],
  amount: ["osszeg", "amount", "terheles/jovairas"],
  debit: ["terheles", "debit", "paid out", "money out"],
  credit: ["jovairas", "credit", "paid in", "money in"],
  currency: ["penznem", "deviza", "currency"],
  counterparty: ["partner neve", "kedvezmenyezett neve", "partner", "counterparty", "payee", "merchant"],
};

export const normalize = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Best-effort guess. ALWAYS print the result and eyeball it with a real file. */
export function guessMapping(headers: string[]): Partial<ColumnMapping> {
  const norm = headers.map(normalize);
  const used = new Set<number>();
  const out: Partial<ColumnMapping> = {};
  for (const key of Object.keys(HEADER_HINTS) as (keyof ColumnMapping)[]) {
    for (const hint of HEADER_HINTS[key]) {
      const idx = norm.findIndex((h, i) => !used.has(i) && (h === hint || h.startsWith(hint)));
      if (idx !== -1) { out[key] = headers[idx]; used.add(idx); break; }
    }
  }
  return out;
}

export function csvToTransactions(
  text: string,
  opts: { mapping?: ColumnMapping; defaultCurrency?: Currency; delimiter?: string } = {},
): { transactions: Transaction[]; errors: string[] } {
  const [headers, ...rows] = parseCsv(text, opts.delimiter);
  const mapping = (opts.mapping ?? guessMapping(headers)) as ColumnMapping;
  if (!mapping.date || !mapping.description || !(mapping.amount || mapping.debit || mapping.credit)) {
    throw new Error(`Couldn't map columns. Headers: ${headers.join(" | ")}. Pass opts.mapping.`);
  }
  const col = (name?: string) => (name ? headers.indexOf(name) : -1);
  const errors: string[] = [];
  const transactions: Transaction[] = [];

  rows.forEach((r, i) => {
    try {
      const get = (name?: string) => (col(name) >= 0 ? (r[col(name)] ?? "").trim() : "");
      const cur = get(mapping.currency).toUpperCase();
      const currency: Currency = cur === "EUR" || cur === "HUF" ? cur : (opts.defaultCurrency ?? "HUF");
      let amount: number;
      if (mapping.amount) amount = parseAmount(get(mapping.amount), currency);
      else {
        const debit = get(mapping.debit);
        const credit = get(mapping.credit);
        amount = (credit ? Math.abs(parseAmount(credit, currency)) : 0) - (debit ? Math.abs(parseAmount(debit, currency)) : 0);
      }
      const counterparty = get(mapping.counterparty) || undefined;
      transactions.push({
        id: `row_${i + 2}`,
        date: parseDate(get(mapping.date)),
        amount,
        currency,
        description: get(mapping.description) || counterparty || "",
        counterparty,
      });
    } catch (e) {
      errors.push(`Row ${i + 2}: ${e instanceof Error ? e.message : String(e)}`); // skip bad rows, don't crash the demo
    }
  });
  return { transactions, errors };
}
