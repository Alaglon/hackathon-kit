"use client";
// Starter shell: form → POST /api/ask → Claude (Zod-validated) → rendered here. Replace freely on Friday.
// Types come from types/ask.ts via z.infer. Never hand-write API types.
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { fetchApi } from "@/lib/api";
import { AskResponse } from "@/types/ask";

export default function Home() {
  const [question, setQuestion] = useState(
    "If I save 50 000 Ft a month at 5% a year, roughly how much do I have after 3 years?",
  );
  const [data, setData] = useState<AskResponse | null>(null);
  const [loading, setLoading] = useState(false);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setData(null);
    const res = await fetchApi("/api/ask", { question }, AskResponse);
    setLoading(false);
    if (!res.ok) return void toast.error(res.error);
    setData(res.data);
    if (res.data.meta.source === "fallback") toast.warning(`AI fallback used: ${res.data.meta.error}`);
  }

  return (
    <main className="mx-auto w-full max-w-2xl p-6 sm:p-10">
      <h1 className="text-2xl font-semibold">Starter shell</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        One real loop: this form → <code>/api/ask</code> → Claude with Zod-validated structured output → back here.
        Health: <a className="underline" href="/api/health">/api/health</a>
      </p>

      <form onSubmit={ask} className="mt-6 flex flex-col gap-3">
        <Textarea value={question} onChange={(e) => setQuestion(e.target.value)} rows={3} />
        <Button type="submit" disabled={loading || !question.trim()} className="self-start">
          {loading ? "Thinking…" : "Ask Claude"}
        </Button>
      </form>

      {loading && <Skeleton className="mt-6 h-40 w-full" />}
      {data && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              ✨ AI explanation
              {data.meta.source === "mock" && <Badge variant="destructive">MOCK</Badge>}
              {data.meta.source === "fallback" && <Badge variant="destructive">FALLBACK</Badge>}
              {data.result.needsProfessional && <Badge variant="secondary">Ask a professional</Badge>}
            </CardTitle>
            <CardDescription>
              {data.meta.model} · attempts: {data.meta.attempts}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="whitespace-pre-wrap">{data.result.answer}</p>
            {data.result.keyPoints.length > 0 && (
              <ul className="list-disc pl-5 text-sm">{data.result.keyPoints.map((p) => <li key={p}>{p}</li>)}</ul>
            )}
            {data.result.assumptions.length > 0 && (
              <p className="text-sm text-muted-foreground">Assumptions: {data.result.assumptions.join(" · ")}</p>
            )}
          </CardContent>
          <CardFooter className="text-xs text-muted-foreground">{data.disclaimer}</CardFooter>
        </Card>
      )}
    </main>
  );
}
