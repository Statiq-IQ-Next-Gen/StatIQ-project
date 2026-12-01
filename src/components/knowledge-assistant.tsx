"use client";

import { FormEvent, useState } from "react";
import { BookOpen, ExternalLink, LoaderCircle, Send, ShieldCheck } from "lucide-react";

type Source = { id: string; name: string; publisher: string; sourceUrl: string; page?: number; excerpt: string };

export function KnowledgeAssistant() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [grounded, setGrounded] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const normalized = question.trim();
    if (!normalized || busy) return;
    setBusy(true);
    setError("");
    setAnswer("");
    setSources([]);
    setGrounded(null);
    try {
      const response = await fetch("/api/ai/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: normalized }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Document knowledge service is unavailable.");
      setAnswer(result.answer);
      setSources(Array.isArray(result.sources) ? result.sources : []);
      setGrounded(result.grounded === true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not reach the document knowledge service.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="knowledge-assistant-title" className="glass-panel space-y-5 rounded-3xl border border-outline-variant/30 p-6 shadow-sm md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary"><BookOpen className="h-5 w-5" /></div>
          <div>
            <h2 id="knowledge-assistant-title" className="font-display text-base font-bold text-on-surface">Statistical document assistant</h2>
            <p className="text-xs text-on-surface-variant">Answers use retrieved documents and show their source references.</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant/40 px-3 py-1 text-[11px] text-on-surface-variant"><ShieldCheck className="h-3.5 w-3.5" />Separate from live official API data</span>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="document-question">Ask a statistical methodology question</label>
        <input id="document-question" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={1000} required placeholder="Ask about a statistical method or an approved handbook…" className="min-h-11 flex-1 rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-4 text-sm text-on-surface outline-none focus:border-primary" />
        <button type="submit" disabled={busy || !question.trim()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-60">
          {busy ? <><LoaderCircle className="h-4 w-4 animate-spin" />Searching sources</> : <><Send className="h-4 w-4" />Ask documents</>}
        </button>
      </form>
      {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {answer && <div aria-live="polite" className="space-y-4 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
          {grounded ? <><ShieldCheck className="h-4 w-4 text-emerald-600" />Grounded in retrieved documents</> : <>Insufficient source evidence</>}
        </div>
        <p className="whitespace-pre-wrap text-sm leading-6 text-on-surface">{answer}</p>
        {sources.length > 0 && <div className="space-y-2 border-t border-outline-variant/30 pt-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-on-surface-variant">Retrieved references</h3>
          {sources.map((source) => <article key={source.id} className="rounded-xl border border-outline-variant/30 p-3">
            <a href={source.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">{source.name}<ExternalLink className="h-3.5 w-3.5" /></a>
            <p className="mt-1 text-xs text-on-surface-variant">{source.publisher}{source.page ? ` · p. ${source.page}` : ""}</p>
            <p className="mt-2 line-clamp-3 text-xs leading-5 text-on-surface-variant">{source.excerpt}</p>
          </article>)}
        </div>}
      </div>}
    </section>
  );
}
