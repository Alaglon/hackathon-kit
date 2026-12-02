# MOCKS.md: what's real and what's fake

Judges' rule: *"Ship the real loop, mock on purpose, say which is which."*
Every mocked piece gets a row here, a `// MOCK:` comment in code, and a visible `MOCK` badge in the UI. Keep this honest; it becomes the real-vs-mock slide.

Status: ✅ real · 🟡 mocked · ⛔ not built (out of scope)

| Part of the product | Status | How it's faked | Labeled in UI? | Code location | What it would take to make real |
|---|---|---|---|---|---|
| _example: Bank connection_ | 🟡 | Synthetic HU transactions from `lib/mock/generate.ts` | "Sample (mock) data" button + badge | `lib/mock/` | PSD2 aggregator (e.g. Salt Edge / GoCardless), ~1 week + licensing |
| _example: EUR→HUF rate_ | 🟡 | Fixed rate 1 € = 395 Ft (date) | Footnote under totals | `app/...` | Free MNB / ECB daily rate API, ~1 hour |
| _example: AI explanation_ | ✅ | n/a: live Claude call | Disclaimer shown | `lib/llm.ts` | n/a |

## Kit-level facts (true before Friday)
- `lib/mock/merchants.ts` prices are rough 2025 ballparks, not live prices.
- Employers and landlords in mock data are fictional; merchant names are real chains, used only for realistic categorization.
