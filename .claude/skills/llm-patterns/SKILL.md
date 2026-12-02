---
name: llm-patterns
description: How this repo calls Claude - plain text, structured JSON output with Zod, tool calling (so the model uses our tested finance maths instead of doing arithmetic), guardrails against confident financial advice, and the disclaimer pattern. Use for any new AI feature.
---

# llm-patterns

Everything goes through `lib/llm.ts`. Model = `ANTHROPIC_MODEL` env var, default `claude-opus-5-5`. Key = `ANTHROPIC_API_KEY`, **server-side only** (API routes / server components, never `"use client"` files).

## 1. Plain text (already wired: `/api/ask`)
```ts
import { askClaude, DISCLAIMER } from "@/lib/llm";
const answer = await askClaude(`Explain this spending summary to the user: ${JSON.stringify(summary)}`);
return Response.json({ answer, disclaimer: DISCLAIMER });
```

## 2. Structured output (JSON you can render)
```ts
import { z } from "zod";
import { askClaudeJson } from "@/lib/llm";

const Insights = z.object({
  insights: z.array(z.object({
    title: z.string(),
    detail: z.string(),
    severity: z.enum(["info", "warning"]),
  })),
});
const result = await askClaudeJson(`Find 3 insights in: ${JSON.stringify(summary)}`, Insights);
// result is typed. Render result.insights directly.
```
- Use `z.enum` for anything you branch on (categories, severities). Keep schemas flat and small.
- Send the model **pre-computed numbers** (from finance-math), not raw transactions, when you can: cheaper, faster, and it can't botch the arithmetic.
- Batch: one call with 50 descriptions beats 50 calls.

## 3. Tool calling (model decides, our code computes)
Use when the user asks free-form questions that need maths ("can I afford a 15M Ft loan over 20 years?").
```ts
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { getClient, MODEL, FINANCE_SYSTEM_PROMPT } from "@/lib/llm";
import { monthlyPayment, totalInterest } from "@/lib/finance/math";

const loanTool = betaZodTool({
  name: "loan_calculator",
  description: "Monthly payment and total interest for an annuity loan. Amounts in HUF forints, rate as decimal per year.",
  inputSchema: z.object({ principal: z.number().int(), annualRate: z.number(), months: z.number().int() }),
  run: async ({ principal, annualRate, months }) =>
    JSON.stringify({ monthlyPayment: monthlyPayment(principal, annualRate, months), totalInterest: totalInterest(principal, annualRate, months) }),
});

const final = await getClient().beta.messages.toolRunner({
  model: MODEL,
  max_tokens: 4000,
  system: FINANCE_SYSTEM_PROMPT + "\nAlways use the tools for calculations. Never compute money amounts yourself.",
  tools: [loanTool],
  messages: [{ role: "user", content: question }],
});
const text = final.content.map(b => (b.type === "text" ? b.text : "")).join("");
```
- The SDK runs the loop: model asks for the tool, our function runs, result goes back, until done.
- Opus/Sonnet 5.5 reject forced `tool_choice: {type: "tool"}` / `"any"`. Steer with the system prompt instead (as above).
- Log tool inputs in dev (`console.log`) so you can explain what happened in the demo.

## 4. Guardrails: explain, don't advise
`FINANCE_SYSTEM_PROMPT` in `lib/llm.ts` already says: explain options and trade-offs, no personal buy/sell/invest instructions, no promised returns, state assumptions, short answers. Reuse it (append to it, don't replace it).

Extra rules for features that touch decisions:
- **Numbers come from code, words come from the model.** If an AI answer contains a number we didn't compute, treat it as unverified.
- Phrase outputs as "Here's what the numbers show / options people consider", not "You should".
- Add to the system prompt for risky topics (investing, debt, crypto, tax): `"If the question needs a licensed adviser (tax filing, specific investments, legal debt issues), say so and explain what to ask them."`
- Don't send real personal data (names, IBANs) to the model in the demo. Strip or use mock data.
- Check `stop_reason === "refusal"`. `askClaude` already turns it into a friendly message, and `askClaudeJson` throws.

## 5. Disclaimer pattern
- Every AI-generated block in the UI shows `DISCLAIMER` (exported from `lib/llm.ts`) in small text directly under it. The API returns it alongside the answer, as `/api/ask` does.
- Visually distinguish AI text (e.g. a ✨ "AI explanation" label) from computed numbers.
- One line in the pitch: "Numbers are calculated by tested code. The AI only explains them, with a disclaimer."

## Speed and cost knobs
- `output_config.effort`: `"low"` (default here, fast) → `"medium"` / `"high"` for harder reasoning.
- `ANTHROPIC_MODEL=claude-haiku-5-5` for bulk or simple calls (categorizing hundreds of rows).
- Vercel functions time out. `/api/ask` sets `export const maxDuration = 60`. Copy that line into every route that calls Claude.
- Streaming is only worth it for long chat answers. Skip it unless the demo needs the typing effect.
