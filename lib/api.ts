// Contract enforcement on BOTH sides of every API route.
//
// Backend:   export const POST = route(AskRequest, AskResponse, async (input) => ({ ... }));
//            → input validated (400 on bad input), output validated (500 if WE broke the contract).
// Frontend:  const res = await fetchApi("/api/ask", { question }, AskResponse);
//            → res is { ok: true, data } | { ok: false, error }, typed via z.infer. No hand-written types.
import { z } from "zod";
import { ApiResult } from "@/types/api";

export function route<I extends z.ZodType, O extends z.ZodType>(
  input: I,
  output: O,
  handler: (data: z.infer<I>, request: Request) => Promise<z.input<O>>,
) {
  return async (request: Request): Promise<Response> => {
    const body = await request.json().catch(() => undefined);
    const parsedIn = input.safeParse(body ?? {});
    if (!parsedIn.success) {
      return Response.json(
        { ok: false, error: "Invalid request", issues: parsedIn.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`) },
        { status: 400 },
      );
    }
    try {
      const result = await handler(parsedIn.data, request);
      const parsedOut = output.safeParse(result);
      if (!parsedOut.success) {
        console.error(`[api ${new URL(request.url).pathname}] response broke its contract:`, z.prettifyError(parsedOut.error));
        return Response.json({ ok: false, error: "Server response failed validation" }, { status: 500 });
      }
      return Response.json({ ok: true, data: parsedOut.data });
    } catch (error) {
      console.error(`[api ${new URL(request.url).pathname}]`, error);
      return Response.json({ ok: false, error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
    }
  };
}

export async function fetchApi<O extends z.ZodType>(url: string, body: unknown, output: O) {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const parsed = ApiResult(output).safeParse(await res.json());
    if (!parsed.success) return { ok: false as const, error: `Unexpected response from ${url} (HTTP ${res.status})` };
    return parsed.data as { ok: true; data: z.infer<O> } | { ok: false; error: string; issues?: string[] };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Network error" };
  }
}
