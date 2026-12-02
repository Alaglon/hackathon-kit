import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AskLlmOutput, AskResponse } from "@/types/ask";
import { Transaction } from "@/types/finance";
import { DemoWorkflowResponse } from "@/types/workflow";
import { mockFromSchema } from "./fromSchema";

describe("mockFromSchema", () => {
  it.each([["AskLlmOutput", AskLlmOutput], ["AskResponse", AskResponse], ["Transaction", Transaction], ["DemoWorkflowResponse", DemoWorkflowResponse]] as const)(
    "%s mock is schema-valid", (_, schema) => {
      expect(schema.safeParse(mockFromSchema(schema as z.ZodType)).success).toBe(true);
    });
  it("is deterministic per seed and respects constraints", () => {
    const S = z.object({ n: z.number().int().min(5).max(7), tags: z.array(z.string()).min(2).max(2), kind: z.enum(["a", "b"]) });
    const a = mockFromSchema(S, 3);
    expect(mockFromSchema(S, 3)).toEqual(a);
    expect(a.n).toBeGreaterThanOrEqual(5);
    expect(a.tags).toHaveLength(2);
  });
});
