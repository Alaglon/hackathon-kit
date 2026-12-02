// ⚠ MOCK: builds schema-valid fake data from any Zod schema, so the frontend can be built
// before the backend/LLM is ready. Deterministic per seed. Strings are visibly fake ("mock …").
import { z } from "zod";

type JsonSchema = {
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: unknown[];
  const?: unknown;
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  minItems?: number;
  maxItems?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  format?: string;
  default?: unknown;
};

export function mockFromSchema<T extends z.ZodType>(schema: T, seed = 1): z.infer<T> {
  const json = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) as JsonSchema;
  let s = seed >>> 0 || 1;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const value = build(json, "value", rand);
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`mockFromSchema couldn't satisfy the schema (add a .default() or simplify): ${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

function build(js: JsonSchema, key: string, rand: () => number): unknown {
  if (js.const !== undefined) return js.const;
  if (js.default !== undefined) return js.default;
  if (js.enum) return js.enum[Math.floor(rand() * js.enum.length)];
  const options = js.anyOf ?? js.oneOf;
  if (options) return build(options.find((o) => o.type !== "null") ?? options[0], key, rand);
  const type = Array.isArray(js.type) ? js.type.find((t) => t !== "null") : js.type;

  switch (type) {
    case "object": {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(js.properties ?? {})) out[k] = build(v, k, rand);
      return out;
    }
    case "array": {
      const min = js.minItems ?? 1;
      const max = Math.max(min, Math.min(js.maxItems ?? 3, min + 2));
      const n = min + Math.floor(rand() * (max - min + 1));
      return Array.from({ length: n }, (_, i) => build(js.items ?? {}, `${key}_${i + 1}`, rand));
    }
    case "integer":
    case "number": {
      const lo = js.minimum ?? (js.exclusiveMinimum !== undefined ? js.exclusiveMinimum + 1 : 0);
      const hi = js.maximum ?? (js.exclusiveMaximum !== undefined ? js.exclusiveMaximum - 1 : lo + 100_000);
      const v = lo + rand() * (hi - lo);
      return type === "integer" ? Math.floor(v) : Math.round(v * 100) / 100;
    }
    case "boolean":
      return rand() < 0.5;
    case "string": {
      if (js.format === "date" || js.pattern?.includes("\\d{4}-\\d{2}-\\d{2}")) return "2025-01-15";
      if (js.format === "date-time") return "2025-01-15T12:00:00.000Z";
      if (js.format === "email") return "mock.user@example.com";
      if (js.format === "uuid") return "00000000-0000-4000-8000-000000000000";
      if (js.format === "uri" || js.format === "url") return "https://example.com/mock";
      let str = `mock ${key.replace(/_/g, " ")}`;
      if (js.minLength && str.length < js.minLength) str = str.padEnd(js.minLength, ".");
      if (js.maxLength && str.length > js.maxLength) str = str.slice(0, js.maxLength);
      return str;
    }
    case "null":
      return null;
    default:
      return null;
  }
}
