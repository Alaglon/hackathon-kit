// /runs: every workflow run, its steps, status and where it failed. Read straight from workflow_steps.
// Doubles as the "trust & observability" demo for judges.
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dbMode } from "@/lib/db";
import { listRuns } from "@/lib/workflow/runner";
import { RunDemoControls } from "./run-demo-controls";

export const dynamic = "force-dynamic";

const statusVariant = { completed: "secondary", running: "outline", failed: "destructive" } as const;

export default async function RunsPage() {
  const runs = await listRuns(20);
  const mode = dbMode();

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6 sm:p-10">
      <div>
        <h1 className="text-2xl font-semibold">Workflow runs</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Same input = same fingerprint. Completed steps are never re-executed; a rerun resumes from the failed step.
        </p>
        {mode === "pglite-memory" && (
          <Badge variant="destructive" className="mt-2">MOCK persistence: in-memory DB (no DATABASE_URL), runs reset on cold start</Badge>
        )}
      </div>

      <RunDemoControls />

      {runs.length === 0 && <p className="text-sm text-muted-foreground">No runs yet. Start one above.</p>}

      {runs.map((run) => (
        <Card key={run.runFingerprint}>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              {run.workflowName}
              <Badge variant={statusVariant[run.status]}>{run.status}</Badge>
              {run.failedStep && <span className="text-sm font-normal text-destructive">failed at: {run.failedStep}</span>}
            </CardTitle>
            <CardDescription className="font-mono text-xs">
              fingerprint {run.runFingerprint.slice(0, 16)}… · started {run.startedAt.slice(0, 19)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Step</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Attempts</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Step key</TableHead>
                  <TableHead>Error / output</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {run.steps.map((s) => (
                  <TableRow key={s.stepKey}>
                    <TableCell>{s.stepIndex + 1}</TableCell>
                    <TableCell className="font-medium">{s.stepName}</TableCell>
                    <TableCell><Badge variant={statusVariant[s.status]}>{s.status}</Badge></TableCell>
                    <TableCell>{s.attempts}</TableCell>
                    <TableCell>{s.durationMs != null ? `${s.durationMs} ms` : "–"}</TableCell>
                    <TableCell className="font-mono text-xs">{s.stepKey.slice(0, 12)}…</TableCell>
                    <TableCell className="max-w-xs truncate text-xs">
                      {s.error ? <span className="text-destructive">{s.error}</span> : JSON.stringify(s.output)?.slice(0, 120)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}
    </main>
  );
}
