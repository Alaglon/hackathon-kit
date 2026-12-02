"use client";
// Buttons to show resume live: run with a simulated failure, then "Resume" with the same seed.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchApi } from "@/lib/api";
import { DemoWorkflowResponse, type DemoWorkflowRequest } from "@/types/workflow";

export function RunDemoControls() {
  const router = useRouter();
  const [seed, setSeed] = useState(1);
  const [busy, setBusy] = useState(false);

  async function start(simulateFailureAt?: DemoWorkflowRequest["simulateFailureAt"]) {
    setBusy(true);
    const res = await fetchApi("/api/workflows/demo", { seed, months: 3, simulateFailureAt }, DemoWorkflowResponse);
    setBusy(false);
    router.refresh();
    if (!res.ok) return void toast.error(res.error);
    const r = res.data;
    if (r.status === "failed") toast.error(`Failed: ${r.error}`);
    else toast.success(r.resumedFrom ? `Resumed from "${r.resumedFrom}", reused: ${r.reusedSteps.join(", ")}`
      : r.executedSteps.length === 0 ? "All steps reused from storage (nothing re-executed)" : "Completed");
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="text-sm text-muted-foreground" htmlFor="seed">Seed (input)</label>
      <Input id="seed" type="number" min={1} value={seed} onChange={(e) => setSeed(Number(e.target.value) || 1)} className="w-24" />
      <Button disabled={busy} variant="destructive" onClick={() => start("summarize")}>Run, fail at step 2</Button>
      <Button disabled={busy} onClick={() => start()}>Run / resume</Button>
      <Button disabled={busy} variant="outline" onClick={() => { setSeed(Math.floor(Math.random() * 100000) + 1); }}>New seed</Button>
    </div>
  );
}
