// Tests the validate → retry-with-error → fallback logic with a fake Anthropic client.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const replies: string[] = [];
const requests: { messages: unknown[] }[] = [];

vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {}
  class Anthropic {
    static AuthenticationError = class extends APIError {};
    static RateLimitError = class extends APIError {};
    messages = {
      create: async (body: { messages: unknown[] }) => {
        requests.push({ messages: [...body.messages] });
        const text = replies.shift() ?? "{}";
        return { stop_reason: "end_turn", content: [{ type: "text", text }] };
      },
    };
  }
  return { default: Anthropic };
});

const Schema = z.object({ answer: z.string().min(3), score: z.number().int().max(10) });
const fallback = { answer: "fallback", score: 0 };

async function load() {
  vi.resetModules();
  vi.stubEnv("LLM_MODE", "");
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  return import("./llm");
}

beforeEach(() => { replies.length = 0; requests.length = 0; });
afterEach(() => vi.unstubAllEnvs());

describe("generateObject", () => {
  it("returns validated data on the first try", async () => {
    const { generateObject } = await load();
    replies.push('{"answer":"hello","score":3}');
    const r = await generateObject({ schema: Schema, prompt: "x", fallback });
    expect(r).toMatchObject({ data: { answer: "hello", score: 3 }, meta: { source: "llm", attempts: 1 } });
  });

  it("retries once with the validation error fed back", async () => {
    const { generateObject } = await load();
    replies.push('{"answer":"hi","score":99}', '{"answer":"fixed","score":9}');
    const r = await generateObject({ schema: Schema, prompt: "x", fallback });
    expect(r).toMatchObject({ data: { answer: "fixed", score: 9 }, meta: { source: "llm", attempts: 2 } });
    const retryMsg = JSON.stringify(requests[1].messages.at(-1));
    expect(retryMsg).toMatch(/failed validation/);
    expect(retryMsg).toMatch(/score/);
  });

  it("returns the typed fallback after two bad answers (incl. non-JSON)", async () => {
    const { generateObject } = await load();
    replies.push("not json", '{"answer":"x"}');
    const r = await generateObject({ schema: Schema, prompt: "x", fallback });
    expect(r).toMatchObject({ data: fallback, meta: { source: "fallback", attempts: 2 } });
    expect(requests).toHaveLength(2);
  });

  it("mock mode returns schema-valid data without calling the API", async () => {
    vi.resetModules();
    vi.stubEnv("LLM_MODE", "mock");
    const { generateObject } = await import("./llm");
    const r = await generateObject({ schema: Schema, prompt: "x", fallback });
    expect(Schema.safeParse(r.data).success).toBe(true);
    expect(r.meta.source).toBe("mock");
    expect(requests).toHaveLength(0);
  });
});
