# llm-patterns

> **Default: no in-app AI spend.** `LLM_MODE=mock` is set locally and on Vercel, so `generateObject` returns schema-valid output labeled `source: "mock"`. The team builds with AI on its own subscriptions. A deployed app can't use subscriptions, only paid API keys. Turning real in-app AI on is a team decision: set a hard spend limit in the Anthropic Console, add `ANTHROPIC_API_KEY`, remove `LLM_MODE`, and prefer `ANTHROPIC_MODEL=claude-haiku-5-5` (~$0.0004/call). Whatever is mocked goes on the real-vs-mock slide.

Every LLM call goes through **`generateObject()` in `lib/llm.ts`**. Provider: Anthropic (`@anthropic-ai/sdk`). Model = `ANTHROPIC_MODEL` (default `claude-opus-5-5`). Key = `ANTHROPIC_API_KEY`, **server-side only** (API routes / server code, never `"use client"` files).
There is no free-text helper on purpose: **every LLM output is a Zod schema in `types/`**.

## 1. Structured output: the only pattern
```ts
// types/insights.ts
export const InsightsLlmOutput = z.object({
  insights: z.array(z.object({
    title: z.string(),
    detail: z.string().describe("1-2 sentences, explain don't advise"),
    severity: z.enum(["info", "warning"]),
  })).max(3),
});

// app/api/insights/route.ts
const { data, meta } = await generateObject({
  schema: InsightsLlmOutput,
  prompt: `Find up to 3 insights in these pre-computed numbers (HUF): ${JSON.stringify(summary)}`,
  fallback: { insights: [] },              // typed, honest, shown if the model fails twice
  headers: ctx?.headers,                   // inside a workflow step: pass fingerprint headers
});
return { result: data, meta, disclaimer: DISCLAIMER };   // meta.source tells the UI llm | fallback | mock
```
What `generateObject` does (in order):
1. Sends the request with **structured output** (`output_config.format` built from the Zod schema), so the model is constrained to the JSON shape.
2. `JSON.parse` + `schema.safeParse`. Constrained decoding can't enforce everything (`.min`, `.max`, regexes), so we always validate.
3. If invalid: **retry once**, appending the model's answer plus a message containing the exact validation error.
4. Still invalid, refused, or an API error: return the **typed fallback** with `meta.source = "fallback"` and `meta.error`.
5. `LLM_MODE=mock`: no API call. Returns `mockFromSchema(schema)` with `meta.source = "mock"`.
Unvalidated model output never leaves `lib/llm.ts`. Tests: `lib/llm.test.ts`.

Schema tips:
- `.describe()` every field. The descriptions are the model's instructions.
- `z.enum` for anything you branch on. Flat and small beats deep and clever.
- Send **pre-computed numbers** (from `lib/finance/math.ts`), not raw transactions, when you can.
- Batch: one call with 50 items beats 50 calls.

## 2. Tool calling (model decides, our code computes)
For free-form questions that need maths ("can I afford a 15M Ft loan over 20 years?"). Final answer still validated: make the last step a `generateObject` over the tool results, or validate the final text yourself.
```ts
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { getClient, MODEL, FINANCE_SYSTEM_PROMPT } from "@/lib/llm";
import { monthlyPayment, totalInterest } from "@/lib/finance/math";

const loanTool = betaZodTool({
  name: "loan_calculator",
  description: "Monthly payment and total interest for an annuity loan. HUF forints, rate as decimal per year.",
  inputSchema: z.object({ principal: z.number().int(), annualRate: z.number(), months: z.number().int() }),
  run: async ({ principal, annualRate, months }) =>
    JSON.stringify({ monthlyPayment: monthlyPayment(principal, annualRate, months), totalInterest: totalInterest(principal, annualRate, months) }),
});
const final = await getClient().beta.messages.toolRunner({
  model: MODEL, max_tokens: 4000,
  system: FINANCE_SYSTEM_PROMPT + "\nAlways use the tools for calculations. Never compute money amounts yourself.",
  tools: [loanTool],
  messages: [{ role: "user", content: question }],
}, { headers: ctx?.headers });
```
- The SDK runs the loop: tool call, our function, result, and so on until done. Tool inputs are Zod-validated by `betaZodTool`.
- Opus/Sonnet 5.5 reject forced `tool_choice` (`any` / `tool`). Steer with the system prompt instead.
- Inside a workflow, wrap the whole tool loop in one `run.step(...)` so it isn't re-billed on resume. For tools with side effects, give each its own step.

## 3. Guardrails: explain, don't advise
`FINANCE_SYSTEM_PROMPT` (in `lib/llm.ts`, used by default) covers: explain options and trade-offs, no personal buy/sell/invest instructions, no promised returns, only use given numbers, list assumptions, say when a licensed adviser is needed.
- **Numbers come from code, words come from the model.** Any number in AI text that we didn't compute is unverified.
- Put `assumptions: z.array(z.string())` and `needsProfessional: z.boolean()` in LLM schemas that touch decisions (see `types/ask.ts`), and render them.
- Don't send real personal data (names, IBANs) to the model in the demo.

## 4. Disclaimer pattern
- Every AI block in the UI: a "✨ AI explanation" label, plus `DISCLAIMER` (from `lib/llm.ts`) in small text under it. API responses include `disclaimer`.
- Badge `MOCK` when `meta.source === "mock"`, `FALLBACK` when `"fallback"` (see `app/page.tsx`).
- Pitch line: "Numbers are calculated by tested code. The AI only explains them, validated against a schema, with a disclaimer."

## Speed and cost knobs
- `output_config.effort` is `"low"` in `generateObject` (fast). Raise it for harder reasoning.
- `ANTHROPIC_MODEL=claude-haiku-5-5` for bulk or simple calls.
- Every route calling the LLM: `export const maxDuration = 60`.
- Switching provider = rewrite `generateObject` internals only. Its signature and the `types/` schemas stay the same.
