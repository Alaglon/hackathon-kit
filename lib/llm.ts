// The ONE place we talk to an LLM. Every call returns data validated against a Zod schema from /types.
//
//   const r = await generateObject({ schema: AskLlmOutput, prompt, fallback: {...} });
//   r.data is always schema-valid. r.meta.source tells you: "llm" | "fallback" | "mock".
//
// Flow: structured output (JSON schema) → JSON.parse → schema.safeParse
//       → on failure: retry ONCE, feeding the validation error back → still bad: return the typed fallback.
// Unvalidated model output never leaves this file.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { LlmMeta } from "@/types/api";
import { mockFromSchema } from "@/lib/mock/fromSchema";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

// ⚠ MOCK switch: LLM_MODE=mock returns schema-valid fake data (no key, no cost). Labeled source: "mock".
export const LLM_MOCKED = process.env.LLM_MODE === "mock";

// Shown under every AI answer in the UI. Judges notice this; keep it.
export const DISCLAIMER =
  "AI-generated, for information only. Not financial advice. Check numbers before acting on them.";

// Guardrail: explain, don't advise. Reuse (append to it, don't replace it).
export const FINANCE_SYSTEM_PROMPT = `You are a helpful personal-finance assistant inside a hackathon demo app.
Rules:
- Explain options, trade-offs and the maths. Do NOT tell the user what they personally should buy, sell or invest in.
- Never promise returns. Say "historically" or "assuming X%" and list the assumption.
- Use only numbers you are given. If you must assume one, list it in the assumptions field.
- If something needs a licensed adviser (tax filing, specific investments, legal debt issues), say so.
- Amounts are usually HUF (Hungarian forint, no decimals) or EUR. Format HUF like "125 000 Ft".
- Be brief.`;

let client: Anthropic | null = null;
export function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set. Add it to .env.local / Vercel, or set LLM_MODE=mock.");
  }
  client ??= new Anthropic();
  return client;
}

export type LlmResult<T> = { data: T; meta: LlmMeta };

export async function generateObject<T extends z.ZodType>(opts: {
  schema: T;
  prompt: string;
  fallback: z.infer<T>; // returned (validated) if the model fails twice; make it honest, e.g. "Couldn't analyse right now"
  system?: string;
  headers?: Record<string, string>; // e.g. workflow ctx.headers (x-run-fingerprint, x-step-key), sent + logged
  maxTokens?: number;
}): Promise<LlmResult<z.infer<T>>> {
  const { schema } = opts;
  if (LLM_MOCKED) {
    return { data: mockFromSchema(schema), meta: { model: "mock", attempts: 0, source: "mock" } };
  }

  const fallback = (error: string, attempts: number): LlmResult<z.infer<T>> => {
    console.error("[llm] fallback:", error, opts.headers ?? "");
    return { data: schema.parse(opts.fallback), meta: { model: MODEL, attempts, source: "fallback", error } };
  };

  const messages: Anthropic.MessageParam[] = [{ role: "user", content: opts.prompt }];
  let lastError = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    let response: Anthropic.Message;
    try {
      response = await getClient().messages.create(
        {
          model: MODEL,
          max_tokens: opts.maxTokens ?? 8000,
          system: opts.system ?? FINANCE_SYSTEM_PROMPT,
          output_config: { effort: "low", format: zodOutputFormat(schema) }, // low effort = fast demo answers
          messages,
        },
        { headers: opts.headers },
      );
    } catch (error) {
      let msg = error instanceof Error ? error.message : String(error);
      if (error instanceof Anthropic.AuthenticationError) msg = "Invalid ANTHROPIC_API_KEY";
      else if (error instanceof Anthropic.RateLimitError) msg = "Rate limited by Anthropic";
      return fallback(msg, attempt); // API/network errors: SDK already retried; don't burn another call
    }
    if (response.stop_reason === "refusal") return fallback("Model declined this request", attempt);

    const text = response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    let json: unknown = undefined;
    try {
      json = JSON.parse(text);
    } catch {
      lastError = "Response was not valid JSON";
    }
    if (json !== undefined) {
      const parsed = schema.safeParse(json);
      if (parsed.success) {
        console.log("[llm] ok", { attempt, model: MODEL, ...opts.headers });
        return { data: parsed.data, meta: { model: MODEL, attempts: attempt, source: "llm" } };
      }
      lastError = z.prettifyError(parsed.error);
    }

    console.warn(`[llm] attempt ${attempt} failed validation:`, lastError);
    // Feed the error back. Pass the assistant content back unchanged (thinking blocks included).
    messages.push(
      { role: "assistant", content: response.content as Anthropic.ContentBlockParam[] },
      { role: "user", content: `Your JSON failed validation:\n${lastError}\nReturn the corrected JSON only.` },
    );
  }
  return fallback(`Invalid output after retry: ${lastError}`, 2);
}
