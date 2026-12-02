# MOCKS.md: what's real and what's fake

Judges' rule: *"Ship the real loop, mock on purpose, say which is which."*
Every mocked piece gets a row here + a `// MOCK:` comment in code + a visible `MOCK` badge in the UI. Keep it honest: this becomes the real-vs-mock slide (docs/demo-pitch.md).

Status: ✅ real · 🟡 mocked · ⛔ not built (out of scope)

| Part of the product | Status | How it's faked | Labeled in UI? | Code location | What it would take to make real |
|---|---|---|---|---|---|
| _example: Bank connection_ | 🟡 | Synthetic HU transactions from `lib/mock/generate.ts` | "Sample (mock) data" button + badge | `lib/mock/` | PSD2 aggregator (e.g. GoCardless / Salt Edge), ~1 week + licensing |
| _example: EUR→HUF rate_ | 🟡 | Fixed rate 1 € = 395 Ft (date) | Footnote under totals | `app/...` | MNB / ECB daily rate API, ~1 hour |
| _example: AI explanation_ | ✅ | n/a: live Claude call, Zod-validated | Disclaimer + source badge | `lib/llm.ts` | n/a |

## Kit-level mock switches (explain them in the demo)
| Switch | Effect | How it's labeled |
|---|---|---|
| `LLM_MODE=mock` (**ON by default**, locally + Vercel: no paid AI) | every LLM call returns `mockFromSchema` data | `meta.source: "mock"` → `MOCK` badge; `/api/health` → `llmMode: "mock"` |
| no `DATABASE_URL` on Vercel | PGlite in memory, data resets on cold start | `MOCK persistence` badge on /runs; `/api/health` → `dbMode: "pglite-memory"` |
| `mockFromSchema` stub routes | frontend built before backend | `// MOCK:` comment + row here |

## Kit-level facts
- `lib/mock/merchants.ts` prices are rough 2025 ballparks, not live prices.
- Mock employers and landlords are fictional. Merchant names are real chains, used only for realistic categorization.
