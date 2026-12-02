"use client";
// Starter shell: proves page → API route → Claude → page works. Replace freely on Friday.
import { useState } from "react";

export default function Home() {
  const [question, setQuestion] = useState("If I save 50 000 Ft a month at 5% a year, roughly how much do I have after 3 years?");
  const [answer, setAnswer] = useState("");
  const [disclaimer, setDisclaimer] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setAnswer("");
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setAnswer(data.answer);
      setDisclaimer(data.disclaimer);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl p-6 sm:p-12">
      <h1 className="text-2xl font-semibold">Hackathon kit: starter shell</h1>
      <p className="mt-1 text-sm text-zinc-500">
        One real loop: this form → <code>/api/ask</code> → Claude → back here. Health check at{" "}
        <a className="underline" href="/api/health">/api/health</a>.
      </p>

      <form onSubmit={ask} className="mt-6 flex flex-col gap-3">
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          rows={3}
          className="w-full rounded-lg border border-zinc-300 bg-white p-3 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <button
          disabled={loading || !question.trim()}
          className="self-start rounded-lg bg-zinc-900 px-4 py-2 text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {loading ? "Thinking…" : "Ask Claude"}
        </button>
      </form>

      {error && <p className="mt-6 rounded-lg bg-red-50 p-3 text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
      {answer && (
        <section className="mt-6 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <p className="whitespace-pre-wrap">{answer}</p>
          <p className="mt-3 text-xs text-zinc-500">{disclaimer}</p>
        </section>
      )}
    </main>
  );
}
