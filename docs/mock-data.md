# mock-data

Two generators:
- **Domain mocks** (this page): realistic Hungarian users and transactions for demos.
- **Schema mocks**: `mockFromSchema(AnyZodSchema)` in `lib/mock/fromSchema.ts` for any API or LLM contract, so the frontend can be built before the backend exists. See docs/contracts.md. `LLM_MODE=mock` uses it for every LLM call.

Generator: `lib/mock/generate.ts`, reference data in `lib/mock/merchants.ts`. Tested in `lib/mock/generate.test.ts`.

## Use it
```bash
npm run mock                              # 3 users × 6 months → mock-data/MOCK-dataset.json + MOCK-*.csv
npm run mock -- --users 5 --months 12 --seed 7
```
```ts
import { generateUser, generateTransactions, generateDataset, toBankCsv } from "@/lib/mock/generate";
const user = generateUser(1);                              // deterministic per seed
const txs = generateTransactions(user, { months: 6 });     // ends last month; pass endMonth: "2025-10" to pin it
const csv = toBankCsv(txs);                                // Hungarian bank-style CSV that lib/finance/csv parses back
```
- To serve it from the app, call the generator in a route or server component. Don't commit big JSON. If you need a static file, put it in `public/mock/` with MOCK in the name.
- A "Load demo data" button that calls `generateTransactions` is the fastest demo path. Label the button **"Load sample (mock) data"**.

## What it produces
- Users: Hungarian names (family name first), city, fictional employer, net salary 380k–850k Ft, rent 170k–320k Ft for ~75%.
- Monthly: salary on the 10th, rent 1st–5th, MVM electricity/gas (gas higher in winter), water, Telekom, BKK pass (Budapest only), random subscriptions (one charged in EUR), groceries at Lidl/Spar/Tesco/Aldi/Penny/CBA, Wolt, Bolt, MOL, dm/Rossmann, eMAG/Alza, occasional ATM and Ryanair (EUR).
- Every transaction has `isMock: true` and an id starting `mock_`. The dataset carries a `_notice`.

## Labeling rules (judges check this)
1. Keep `isMock` on every record. Never strip it when mapping or storing.
2. In the UI, any screen showing mock data shows a visible badge: `MOCK DATA`.
3. Add a row to MOCKS.md for each mocked source (e.g. "Bank connection → mock CSV generator").
4. Prices in `merchants.ts` are rough 2025 ballparks, not live prices. Don't present them as facts.

## Extending
- New merchant: add to `VARIABLE` / `BILLS` / `SUBSCRIPTIONS` in `merchants.ts`. Make sure `categorize()` recognizes it (add a keyword) or it lands in "Other".
- New persona (student, family, freelancer with irregular income): add an option to `generateUser`, and keep it seeded.
- After changes: `npm test` (determinism + CSV round-trip tests catch most breakage).
