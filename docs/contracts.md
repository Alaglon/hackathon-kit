# contracts: Zod schemas in `types/` are the API

**Rule:** every request body, response body and LLM output is a Zod schema in `types/`. Frontend and backend import the same schema. Types come from `z.infer`, never hand-written. No OpenAPI.

## Files
- `types/api.ts`: envelope `{ ok: true, data } | { ok: false, error, issues? }`, plus `LlmMeta` (model, attempts, source: llm | fallback | mock).
- `types/finance.ts`: `Currency`, `Money`, `Transaction` (amounts are integer minor units).
- `types/ask.ts`: the starter loop (`AskRequest`, `AskLlmOutput`, `AskResponse`).
- `types/workflow.ts`: runner records + the demo workflow.
- New feature, new file: `types/<feature>.ts` with `<Thing>Request`, `<Thing>Response`, `<Thing>LlmOutput`.

## Backend: `route()` validates both directions
```ts
// app/api/insights/route.ts
export const maxDuration = 60;
export const POST = route(InsightsRequest, InsightsResponse, async (input) => {
  ...
  return { ... };          // must match InsightsResponse or the client gets a 500 (and the log says why)
});
```
- Bad input → `400 { ok: false, error: "Invalid request", issues: ["field: message"] }`.
- Thrown error → `500 { ok: false, error }`, logged with the route path.
- GET routes: no body, so validate query params with `Schema.parse(Object.fromEntries(new URL(req.url).searchParams))`.

## Frontend: `fetchApi()` validates what comes back
```ts
const res = await fetchApi("/api/insights", { month: "2025-10" }, InsightsResponse);
if (!res.ok) return toast.error(res.error);
res.data   // typed as z.infer<typeof InsightsResponse>
```
Types for props and state: `import type { InsightsResponse } from "@/types/insights"` (the type and the schema share a name).

## Build the frontend before the backend: schema mocks
```ts
import { mockFromSchema } from "@/lib/mock/fromSchema";
const fake = mockFromSchema(InsightsResponse, 1);   // schema-valid, deterministic, strings say "mock …"
```
- Use it in a stub route (`return mockFromSchema(InsightsResponse)` inside `route()`) and mark it `// MOCK:` plus a MOCKS.md row until the real handler lands.
- `LLM_MODE=mock` does the same for every LLM call app-wide.
- If it throws "couldn't satisfy the schema", add `.default(...)` to the tricky field or simplify it.

## Changing a contract (multi-agent rule)
- Schemas are shared, so **one owner per `types/` file** (listed in PLAN.md). Others ask in HANDOFF.md or PLAN.md.
- Prefer **additive** changes (new optional fields). Renames and removals: same commit updates both sides, merged to main quickly.
- Contract first: merge the schema (and a mock stub route) to main before frontend and backend work in parallel.
