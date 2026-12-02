import { describe, expect, it } from "vitest";
import { categorize } from "./categorize";
import { csvToTransactions, guessMapping, parseCsv, parseDate } from "./csv";
import { allocate, convert, formatMoney, parseAmount, totalsByCurrency } from "./money";
import { detectRecurring, merchantKey } from "./recurring";
import type { Transaction } from "./types";

const sp = (s: string) => s.replace(/\s/g, " ");

describe("money", () => {
  it.each([
    ["12 500", "HUF", 12500], ["-12 500 Ft", "HUF", -12500], ["1.234.567", "HUF", 1234567],
    ["1 234,00", "HUF", 1234], ["1 234,50", "HUF", 1235], ["12500-", "HUF", -12500],
    ["12.50", "EUR", 1250], ["12,5", "EUR", 1250], ["1.234,56", "EUR", 123456], ["1,234.56", "EUR", 123456],
    ["€-3.99", "EUR", -399], ["(45,00)", "EUR", -4500], ["+100", "EUR", 10000], ["1 234,56", "EUR", 123456],
    ["1.234,565", "EUR", 123457], ["0,5", "EUR", 50],
  ] as const)("parseAmount(%s, %s) = %i", (raw, cur, expected) => {
    expect(parseAmount(raw, cur)).toBe(expected);
  });
  it("rejects garbage", () => expect(() => parseAmount("abc", "HUF")).toThrow());
  it("formats HUF without decimals and EUR with cents", () => {
    expect(sp(formatMoney(125000, "HUF"))).toBe("125 000 Ft");
    expect(sp(formatMoney(1250, "EUR"))).toBe("12,50 €");
  });
  it("allocate never loses a unit", () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(-100, [1, 1, 1]).reduce((a, b) => a + b)).toBe(-100);
  });
  it("convert EUR cents → HUF forints", () => {
    expect(convert(1250, "EUR", "HUF", 395.5)).toBe(4944); // 12.50 € × 395.5
    expect(convert(10000, "HUF", "EUR", 1 / 400)).toBe(2500); // 10 000 Ft → 25.00 €
  });
  it("totals stay per currency", () => {
    expect(totalsByCurrency([{ amount: 100, currency: "HUF" }, { amount: 5, currency: "EUR" }, { amount: -40, currency: "HUF" }]))
      .toEqual({ HUF: 60, EUR: 5 });
  });
});

describe("csv", () => {
  it("parses quotes, escaped quotes, semicolons, CRLF and BOM", () => {
    const rows = parseCsv('﻿a;b;c\r\n"x;1";"say ""hi""";3\r\n');
    expect(rows).toEqual([["a", "b", "c"], ["x;1", 'say "hi"', "3"]]);
  });
  it.each([["2024.03.15.", "2024-03-15"], ["2024-03-15 10:22:01", "2024-03-15"], ["15.03.2024", "2024-03-15"], ["5/3/2024", "2024-03-05"]])(
    "parseDate(%s)", (raw, iso) => expect(parseDate(raw)).toBe(iso),
  );
  it("guesses Hungarian bank headers", () => {
    const m = guessMapping(["Könyvelés dátuma", "Összeg", "Pénznem", "Partner neve", "Közlemény"]);
    expect(m).toMatchObject({ date: "Könyvelés dátuma", amount: "Összeg", currency: "Pénznem", counterparty: "Partner neve", description: "Közlemény" });
  });
  it("converts a Hungarian export, skipping bad rows instead of crashing", () => {
    const csv = [
      "Könyvelés dátuma;Összeg;Pénznem;Partner neve;Közlemény",
      "2025.01.10.;650 000;HUF;Példa Kft.;Munkabér január",
      "2025.01.12.;-12 990;HUF;LIDL;Vásárlás",
      "rossz dátum;-1;HUF;x;y",
    ].join("\n");
    const { transactions, errors } = csvToTransactions(csv);
    expect(transactions).toHaveLength(2);
    expect(transactions[1]).toMatchObject({ date: "2025-01-12", amount: -12990, currency: "HUF", counterparty: "LIDL" });
    expect(errors).toHaveLength(1);
  });
  it("converts a Revolut-style export (comma, EUR, dot decimals, uses Completed Date)", () => {
    const csv = "Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance\n" +
      "CARD_PAYMENT,Current,2025-02-01 09:00:00,2025-02-02 09:00:00,Spotify,-10.99,0.00,EUR,COMPLETED,100.00";
    const { transactions } = csvToTransactions(csv);
    expect(transactions[0]).toMatchObject({ date: "2025-02-02", amount: -1099, currency: "EUR", description: "Spotify" });
  });
  it("supports separate debit/credit columns", () => {
    const csv = "Date;Description;Debit;Credit\n2025-01-01;Rent;250 000;\n2025-01-02;Salary;;600 000";
    const { transactions } = csvToTransactions(csv, { mapping: { date: "Date", description: "Description", debit: "Debit", credit: "Credit" } });
    expect(transactions.map((t) => t.amount)).toEqual([-250000, 600000]);
  });
});

describe("categorize", () => {
  it.each([
    ["LIDL 0123 BUDAPEST", -5000, "Groceries"], ["MVM Next Energiakereskedelmi Zrt.", -15000, "Utilities"],
    ["Munkabér 2025/01", 600000, "Income"], ["NETFLIX.COM", -4490, "Subscriptions"], ["Wolt Budapest", -6500, "Eating out & delivery"],
    ["Sarki bolt", -800, "Other"], ["Random refund", 1000, "Other income"], ["BOLT.EU/R/2501", -2900, "Transport"],
  ] as const)("%s → %s", (description, amount, cat) => expect(categorize({ description, amount })).toBe(cat));
});

describe("recurring", () => {
  const tx = (date: string, amount: number, description: string, currency: "HUF" | "EUR" = "HUF"): Transaction =>
    ({ id: date + description, date, amount, currency, description });

  it("cleans merchant names", () => {
    expect(merchantKey({ description: "NETFLIX.COM 4521*1234 2024.03.05" })).toBe("netflix.com");
  });
  it("finds a monthly fixed subscription and ignores irregular grocery runs", () => {
    const txs = [
      tx("2025-01-05", -4490, "NETFLIX.COM 1111"), tx("2025-02-05", -4490, "NETFLIX.COM 2222"),
      tx("2025-03-05", -4490, "NETFLIX.COM 3333"), tx("2025-04-04", -4490, "NETFLIX.COM 4444"),
      tx("2025-01-03", -8000, "LIDL"), tx("2025-01-09", -12000, "LIDL"), tx("2025-01-30", -3000, "LIDL"), tx("2025-02-02", -9000, "LIDL"),
    ];
    const found = detectRecurring(txs);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ merchant: "netflix.com", cadence: "monthly", typicalAmount: -4490, fixedAmount: true, monthlyCost: 4490, nextExpectedDate: "2025-05-04" });
  });
  it("finds variable utilities within tolerance, and weekly payments", () => {
    const util = detectRecurring([tx("2025-01-15", -14000, "MVM"), tx("2025-02-14", -15500, "MVM"), tx("2025-03-17", -13200, "MVM")]);
    expect(util[0]).toMatchObject({ cadence: "monthly", fixedAmount: false });
    const weekly = detectRecurring([tx("2025-01-01", -1000, "Gym"), tx("2025-01-08", -1000, "Gym"), tx("2025-01-15", -1000, "Gym")]);
    expect(weekly[0]).toMatchObject({ cadence: "weekly", monthlyCost: 4333 });
  });
  it("requires minOccurrences", () => {
    expect(detectRecurring([tx("2025-01-05", -4490, "NETFLIX"), tx("2025-02-05", -4490, "NETFLIX")])).toHaveLength(0);
  });
});
