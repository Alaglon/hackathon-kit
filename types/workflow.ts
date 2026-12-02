// Contracts for the workflow runner, the demo workflow and the /runs page.
import { z } from "zod";

export const StepStatus = z.enum(["running", "completed", "failed"]);
export type StepStatus = z.infer<typeof StepStatus>;

export const StepRecord = z.object({
  runFingerprint: z.string(),
  workflowName: z.string(),
  stepKey: z.string(),
  stepName: z.string(),
  stepIndex: z.number().int(),
  status: StepStatus,
  output: z.unknown().optional(),
  error: z.string().nullable(),
  attempts: z.number().int(),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  durationMs: z.number().int().nullable(),
});
export type StepRecord = z.infer<typeof StepRecord>;

export const RunSummary = z.object({
  runFingerprint: z.string(),
  workflowName: z.string(),
  status: z.enum(["running", "completed", "failed"]),
  failedStep: z.string().nullable(),
  startedAt: z.string(),
  steps: z.array(StepRecord),
});
export type RunSummary = z.infer<typeof RunSummary>;

// ---- Demo workflow (proves fingerprinting + resume; not a product feature) ----
export const DemoWorkflowRequest = z.object({
  seed: z.number().int().min(1).max(1_000_000), // same seed = same input = same fingerprint
  months: z.number().int().min(1).max(12).default(3),
  simulateFailureAt: z.enum(["load-transactions", "summarize", "explain"]).optional(), // NOT part of the fingerprint
});
export type DemoWorkflowRequest = z.infer<typeof DemoWorkflowRequest>;

export const DemoSummary = z.object({
  userName: z.string(),
  months: z.number().int(),
  incomeHuf: z.number().int(),
  spendingHuf: z.number().int(),
  savingsRate: z.number(),
  topCategories: z.array(z.object({ category: z.string(), amountHuf: z.number().int() })),
  subscriptionsMonthlyHuf: z.number().int(),
});
export type DemoSummary = z.infer<typeof DemoSummary>;

export const DemoExplanation = z.object({
  headline: z.string().describe("One sentence summary of the month(s)"),
  observations: z.array(z.string()).max(3).describe("Up to 3 observations, explain don't advise"),
});
export type DemoExplanation = z.infer<typeof DemoExplanation>;

export const DemoWorkflowResponse = z.object({
  runFingerprint: z.string(),
  status: z.enum(["completed", "failed"]),
  resumedFrom: z.string().nullable(), // first step that actually executed this time (null = all reused)
  executedSteps: z.array(z.string()),
  reusedSteps: z.array(z.string()),
  error: z.string().nullable(),
  summary: DemoSummary.nullable(),
  explanation: DemoExplanation.nullable(),
});
export type DemoWorkflowResponse = z.infer<typeof DemoWorkflowResponse>;
