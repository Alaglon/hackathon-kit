// The ONE place we talk to Claude. Every feature calls askClaude() (plain text)
// or copies the patterns in .claude/skills/llm-patterns/SKILL.md (JSON / tools).
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

// Shown under every AI answer in the UI. Judges notice this; keep it.
export const DISCLAIMER =
  "AI-generated, for information only. Not financial advice. Check numbers before acting on them.";

// Guardrail: explain, don't advise. Reused by every finance-flavoured prompt.
export const FINANCE_SYSTEM_PROMPT = `You are a helpful personal-finance assistant inside a hackathon demo app.
Rules:
- Explain options, trade-offs and the maths. Do NOT tell the user what they personally should buy, sell or invest in.
- Never promise returns. Say "historically" or "assuming X%" and state the assumption.
- If numbers are given, show the calculation briefly. If you are unsure, say so.
- Amounts are usually HUF (Hungarian forint, no decimals) or EUR. Format HUF like "125 000 Ft".
- Keep answers short: max ~150 words unless asked for more.`;

// Lazy so a missing key fails at call time with a clear message, not at build time.
let client: Anthropic | null = null;
export function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set. Copy .env.example to .env.local (or add it in Vercel).");
  }
  client ??= new Anthropic();
  return client;
}

export async function askClaude(userMessage: string, system: string = FINANCE_SYSTEM_PROMPT): Promise<string> {
  const response = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    system,
    // "low" effort = fast answers for a live demo. Raise to "medium"/"high" for harder reasoning.
    output_config: { effort: "low" },
    // If Claude's safety filter wrongly declines, Anthropic retries on a fallback model automatically.
    // (Haiku has no server-side fallback, so we only send it for Opus/Sonnet.)
    ...(MODEL.includes("haiku")
      ? {}
      : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
    messages: [{ role: "user", content: userMessage }],
  });

  if (response.stop_reason === "refusal") {
    return "The model declined to answer this one. Try rephrasing the question.";
  }
  return response.content
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("")
    .trim();
}

/**
 * Structured output: Claude's reply is forced to match the Zod schema and comes back as a typed object.
 *   const Cat = z.object({ category: z.string(), confidence: z.enum(["low", "medium", "high"]) });
 *   const result = await askClaudeJson("Categorize: WOLT BUDAPEST -6500 Ft", Cat);
 * Throws if the model refuses or the output can't be parsed; catch it and show a friendly error.
 */
export async function askClaudeJson<T extends z.ZodType>(
  userMessage: string,
  schema: T,
  system: string = FINANCE_SYSTEM_PROMPT,
): Promise<z.infer<T>> {
  const response = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 8000,
    system,
    output_config: { effort: "low", format: zodOutputFormat(schema) },
    messages: [{ role: "user", content: userMessage }],
  });
  if (response.stop_reason === "refusal") throw new Error("Model declined this request");
  if (response.parsed_output == null) throw new Error("Model output did not match the schema");
  return response.parsed_output as z.infer<T>;
}
