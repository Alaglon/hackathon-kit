// Demo workflow: proves fingerprinting + resume. Not a product feature. Copy its shape for real workflows.
//   1. load-transactions  ⚠ MOCK data (lib/mock), deterministic per seed
//   2. summarize          REAL tested finance code (no LLM arithmetic)
//   3. explain            REAL LLM call, Zod-validated structured output (or LLM_MODE=mock)
import { categorize, spendByCategory } from "@/lib/finance/categorize";
import { savingsRate } from "@/lib/finance/math";
import { detectRecurring } from "@/lib/finance/recurring";
import { generateObject } from "@/lib/llm";
import { generateTransactions, generateUser } from "@/lib/mock/generate";
import { Transaction } from "@/types/finance";
import { DemoExplanation, DemoSummary, type DemoWorkflowRequest, type DemoWorkflowResponse } from "@/types/workflow";
import { z } from "zod";
import { runWorkflow } from "./runner";

export const DEMO_WORKFLOW = "demo-monthly-summary";
const Loaded = z.object({ userName: z.string(), transactions: z.array(Transaction) });

export async function runDemoWorkflow(
  req: DemoWorkflowRequest,
  hooks: { beforeStep?: (step: string) => void | Promise<void> } = {},
): Promise<DemoWorkflowResponse> {
  const input = { seed: req.seed, months: req.months }; // simulateFailureAt is NOT part of the fingerprint
  const before = async (step: string) => {
    await hooks.beforeStep?.(step);
    if (req.simulateFailureAt === step) throw new Error(`Simulated failure at "${step}"`);
  };

  const result = await runWorkflow(DEMO_WORKFLOW, input, async (run) => {
    const loaded = await run.step("load-transactions", input, async () => {
      await before("load-transactions");
      const user = generateUser(req.seed);
      // MOCK: synthetic transactions (see MOCKS.md). Fixed endMonth keeps the output deterministic.
      return { userName: user.name, transactions: generateTransactions(user, { months: req.months, endMonth: "2025-10" }) };
    }, Loaded);

    const summary = await run.step("summarize", loaded, async () => {
      await before("summarize");
      const huf = loaded.transactions.filter((t) => t.currency === "HUF");
      const income = huf.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
      const spending = huf.filter((t) => t.amount < 0).reduce((s, t) => s - t.amount, 0);
      const top = Object.entries(spendByCategory(huf)).sort((a, b) => b[1] - a[1]).slice(0, 3);
      const subs = detectRecurring(huf).filter(
        (r) => r.typicalAmount < 0 && categorize({ description: r.merchant, amount: -1 }) === "Subscriptions");
      return {
        userName: loaded.userName,
        months: req.months,
        incomeHuf: income,
        spendingHuf: spending,
        savingsRate: Math.round(savingsRate(income, spending) * 1000) / 1000,
        topCategories: top.map(([category, amountHuf]) => ({ category, amountHuf })),
        subscriptionsMonthlyHuf: subs.reduce((s, r) => s + r.monthlyCost, 0),
      };
    }, DemoSummary);

    const explanation = await run.step("explain", summary, async (ctx) => {
      await before("explain");
      const r = await generateObject({
        schema: DemoExplanation,
        prompt: `Explain this person's last ${summary.months} months of finances (pre-computed, amounts in HUF forints). Use only these numbers.\n${JSON.stringify(summary)}`,
        fallback: { headline: "Explanation unavailable right now.", observations: [] },
        headers: ctx.headers,
      });
      // A fallback means the LLM failed: fail the step so a rerun retries it instead of caching the fallback.
      if (r.meta.source === "fallback") throw new Error(`LLM failed: ${r.meta.error}`);
      return r.data;
    }, DemoExplanation);

    return { summary, explanation };
  });

  return {
    runFingerprint: result.runFingerprint,
    status: result.status,
    resumedFrom: result.reusedSteps.length > 0 ? (result.executedSteps[0] ?? null) : null,
    executedSteps: result.executedSteps,
    reusedSteps: result.reusedSteps,
    error: result.error,
    summary: result.output?.summary ?? null,
    explanation: result.output?.explanation ?? null,
  };
}
