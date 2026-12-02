// page → POST /api/ask {question} → Claude → {answer}. The reference "real loop".
import Anthropic from "@anthropic-ai/sdk";
import { askClaude, DISCLAIMER, MODEL } from "@/lib/llm";

export const maxDuration = 60; // seconds; Vercel's default can be too short for LLM calls

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!question) return Response.json({ error: "Send { question: string }" }, { status: 400 });
  if (question.length > 4000) return Response.json({ error: "Question too long" }, { status: 400 });

  try {
    const answer = await askClaude(question);
    return Response.json({ answer, model: MODEL, disclaimer: DISCLAIMER });
  } catch (error) {
    console.error("[/api/ask]", error);
    let message = error instanceof Error ? error.message : "Unknown error";
    if (error instanceof Anthropic.AuthenticationError) message = "Invalid ANTHROPIC_API_KEY";
    else if (error instanceof Anthropic.RateLimitError) message = "Rate limited by Anthropic, retry in a few seconds";
    return Response.json({ error: message }, { status: 500 });
  }
}
