// The reference "real loop": page → POST /api/ask → Claude (Zod-validated structured output) → page.
// Input and output are validated against types/ask.ts by route().
import { route } from "@/lib/api";
import { DISCLAIMER, generateObject } from "@/lib/llm";
import { AskLlmOutput, AskRequest, AskResponse } from "@/types/ask";

export const maxDuration = 60; // seconds; LLM calls can exceed Vercel's default

export const POST = route(AskRequest, AskResponse, async ({ question }) => {
  const { data, meta } = await generateObject({
    schema: AskLlmOutput,
    prompt: question,
    fallback: {
      answer: "Sorry, I couldn't produce a reliable answer right now. Please try again.",
      keyPoints: [],
      assumptions: [],
      needsProfessional: false,
    },
  });
  return { result: data, meta, disclaimer: DISCLAIMER };
});
