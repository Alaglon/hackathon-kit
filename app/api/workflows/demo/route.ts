// POST /api/workflows/demo { seed, months?, simulateFailureAt? } → runs (or resumes) the 3-step demo workflow.
import { route } from "@/lib/api";
import { runDemoWorkflow } from "@/lib/workflow/demo";
import { DemoWorkflowRequest, DemoWorkflowResponse } from "@/types/workflow";

export const maxDuration = 60;

export const POST = route(DemoWorkflowRequest, DemoWorkflowResponse, (input) => runDemoWorkflow(input));
