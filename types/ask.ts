// Contract for the starter "ask" loop: page → POST /api/ask → Claude (structured) → page.
import { z } from "zod";
import { LlmMeta } from "./api";

export const AskRequest = z.object({
  question: z.string().trim().min(1, "Ask something").max(4000),
});
export type AskRequest = z.infer<typeof AskRequest>;

/** Exactly what the model must return (structured output). Keep LLM schemas flat and small. */
export const AskLlmOutput = z.object({
  answer: z.string().describe("Plain-language answer, max ~120 words. Explain, don't advise."),
  keyPoints: z.array(z.string()).max(5).describe("Up to 5 short bullet points"),
  assumptions: z.array(z.string()).describe("Any assumed rates, prices or facts. Empty if none."),
  needsProfessional: z.boolean().describe("True if this needs a licensed adviser (tax, investments, legal debt)"),
});
export type AskLlmOutput = z.infer<typeof AskLlmOutput>;

export const AskResponse = z.object({
  result: AskLlmOutput,
  meta: LlmMeta,
  disclaimer: z.string(),
});
export type AskResponse = z.infer<typeof AskResponse>;
