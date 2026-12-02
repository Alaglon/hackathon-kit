---
name: finance-data
description: Parse bank CSV exports (OTP, K&H, Erste, Revolut, Wise), categorize transactions, detect recurring payments/subscriptions, and handle HUF/EUR amounts as integer minor units. Use whenever the app ingests or analyses transactions.
---

# finance-data

Code lives in `lib/finance/` and is tested (`lib/finance/data.test.ts`). **Use it, don't rewrite it.**

## Money rules (non-negotiable)
- Amounts are **integers in minor units**: HUF = whole forints (`12500`), EUR = cents (`1250` = €12.50). Never floats, never `parseFloat` on a bank string.
- Sign: **negative = money out**, positive = money in.
- Never add HUF and EUR together. Use `totalsByCurrency()` or `convert(minor, from, to, rate)`, and show the rate and its date in the UI. A hard-coded rate is a **mock**, so add it to MOCKS.md.
- Display only through `formatMoney(minor, currency)` → `125 000 Ft`, `12,50 €`.
- Dates are `"YYYY-MM-DD"` strings. Compare with `localeCompare`, do day maths with `dayNumber()` / `addDays()` from `recurring.ts`.

## Ingest a CSV
```ts
import { csvToTransactions, guessMapping, parseCsv } from "@/lib/finance/csv";
const { transactions, errors } = csvToTransactions(fileText);            // auto-guesses columns
// If guessing fails, map explicitly:
csvToTransactions(fileText, { mapping: { date: "Könyvelés dátuma", amount: "Összeg", description: "Közlemény", currency: "Pénznem", counterparty: "Partner neve" } });
// Separate debit/credit columns: mapping.debit / mapping.credit instead of amount.
```
- Handles `;` `,` tab, quotes, BOM, `1 234,56`, `1.234,56`, `1,234.56`, `-12 500 Ft`, `12500-`, `(45,00)`, `2024.03.15.`, `15.03.2024`.
- Bad rows go into `errors` and are skipped. Show the count, don't crash.
- **Before trusting a new bank format:** run `parseCsv(text).slice(0, 3)` and `guessMapping(headers)` and look at them. US `m/d/y` dates are NOT supported.
- Browser upload: read with `await file.text()`. Hungarian banks sometimes export Windows-1250. If you see `�`, use `new TextDecoder("windows-1250").decode(await file.arrayBuffer())`.

## Categorize
```ts
import { categorizeAll, spendByCategory } from "@/lib/finance/categorize";
const categorized = categorizeAll(transactions);       // keyword rules, instant, explainable
const byCat = spendByCategory(categorized.filter(t => t.currency === "HUF"));
```
- Rules are in `CATEGORY_RULES` (accent-free lowercase keywords, first match wins). Add merchants there.
- Short keywords cause false matches ("bolt" means "shop" in Hungarian, so use `"bolt.eu"`). Pad short ones with spaces: `" dm "`.
- **LLM fallback, only for leftovers** (`category === "Other"`): batch the unique descriptions into ONE `askClaudeJson` call with a `z.enum([...categories])` schema (see llm-patterns). Cache the result by description. Say "rules + AI for the rest" in the demo.

## Recurring payments / subscriptions
```ts
import { detectRecurring } from "@/lib/finance/recurring";
const recurring = detectRecurring(transactions);   // [{ merchant, cadence, typicalAmount, monthlyCost, nextExpectedDate, fixedAmount, ... }]
const subscriptions = recurring.filter(r => r.typicalAmount < 0 && r.fixedAmount);
```
- Groups by cleaned merchant name (`merchantKey` strips card numbers, dates, "POS"), then requires ≥3 hits with regular gaps (weekly/monthly/quarterly/yearly) and amounts within ±15%.
- With <3 months of data, pass `{ minOccurrences: 2 }` and say so in the UI (more false positives).
- `fixedAmount: true` means a subscription. Variable but regular means a bill (utilities).

## Hungarian context worth knowing
- Salary arrives ~10th of the month ("Munkabér"). Rent ("albérlet") usually 1st–5th.
- Utilities: MVM Next (electricity/gas), Fővárosi Vízművek (water), FCSM, Díjbeszedő. Telco: Telekom, Yettel, One, Digi.
- ÁFA (VAT) is 27%. THM = APR. SZJA = personal income tax (15%).
- Grocery chains: Lidl, Aldi, Spar, Tesco, Auchan, Penny, CBA, Coop. Delivery: Wolt, Foodora.
