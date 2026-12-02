// Shared envelope for every API route: { ok: true, data } | { ok: false, error }.
import { z } from "zod";

export const ApiError = z.object({ ok: z.literal(false), error: z.string(), issues: z.array(z.string()).optional() });
export type ApiError = z.infer<typeof ApiError>;

/** Wrap a data schema in the success envelope: ApiOk(AskResponse) → { ok: true, data: AskResponse } */
export const ApiOk = <T extends z.ZodType>(data: T) => z.object({ ok: z.literal(true), data });

/** What the frontend parses: success or error. */
export const ApiResult = <T extends z.ZodType>(data: T) => z.discriminatedUnion("ok", [ApiOk(data), ApiError]);

/** Every LLM-backed response says how it was produced, so the UI can label fallback/mock output. */
export const LlmMeta = z.object({
  model: z.string(),
  attempts: z.number().int(), // 0 = mocked, 1 = first try ok, 2 = needed the retry
  source: z.enum(["llm", "fallback", "mock"]),
  error: z.string().optional(),
});
export type LlmMeta = z.infer<typeof LlmMeta>;
