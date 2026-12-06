"use client";

import { useMemo, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { NEED_LABEL, detectNeeds, findModels, type NeedKey } from "@/lib/models/match";
import type { Model } from "@/lib/models/normalize";

const EXAMPLES = [
  "Pull totals out of scanned invoices, cheaply at high volume",
  "A coding agent that fixes bugs across a large codebase",
  "Self-host a private customer-support chatbot on our own GPUs",
  "Transcribe podcast episodes and write show notes",
  "Solve olympiad-style math proofs",
  "Generate a logo for my startup",
];

/** "Find a model": describe the task in plain words, get a shortlist with the reason for each pick. */
export function Finder({ models, renderCard }: { models: Model[]; renderCard: (m: Model, list: Model[]) => React.ReactNode }) {
  const [text, setText] = useState("");
  const [asked, setAsked] = useState<{ query: string; needs: NeedKey[] } | null>(null);

  const results = useMemo(() => (asked ? findModels(asked.query, models, { needs: asked.needs }) : []), [asked, models]);
  const list = results.map((r) => r.model);

  const ask = (q: string) => {
    const query = q.trim();
    if (!query) return;
    setText(query);
    setAsked({ query, needs: detectNeeds(query) });
  };

  return (
    <section aria-label="Find a model" className="space-y-5">
      <div className="rounded-2xl border border-glass-card-border bg-sun-surface p-4 sm:p-5 shadow-glass-sm">
        <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-sun-dark">Find a model for your task</h2>
        <p className="mt-0.5 text-xs text-sun-muted">
          Describe the problem you are solving or the task you want done, in plain words. The hub reads what the task needs and shortlists models.
        </p>
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(text);
              }
            }}
            rows={2}
            maxLength={500}
            placeholder="e.g. Summarise 200-page contracts and flag risky clauses, data must stay on our servers"
            aria-label="Describe your task"
            className="min-h-[3.5rem] flex-1 resize-y rounded-xl border border-glass-card-border bg-sun-bg px-3 py-2 text-sm text-sun-dark placeholder:text-sun-muted/70 focus:outline-none focus:border-sun-orange"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-sun-yellow px-4 py-2 text-sm font-semibold text-zinc-900 hover:brightness-95 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" /> Find models
          </button>
        </form>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-sun-subtle self-center mr-1">Try</span>
          {EXAMPLES.map((q) => (
            <button key={q} onClick={() => ask(q)} className="rounded-full border border-glass-card-border px-2.5 py-1 text-[11px] text-sun-dark hover:bg-sun-dark/5">
              {q}
            </button>
          ))}
        </div>
      </div>

      {asked && (
        <>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-sun-muted mr-1">{asked.needs.length ? "Reading this as:" : "No specific needs spotted, matching on words only."}</span>
            {asked.needs.map((k) => (
              <span key={k} className="inline-flex items-center gap-1 rounded-full bg-sun-yellow-dim px-2.5 py-1 font-semibold text-sun-dark">
                {NEED_LABEL[k]}
                <button
                  onClick={() => setAsked({ ...asked, needs: asked.needs.filter((n) => n !== k) })}
                  aria-label={`Drop "${NEED_LABEL[k]}"`}
                  title="Not what I meant - drop it"
                  className="text-sun-muted hover:text-sun-dark"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          {results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-glass-card-border p-10 text-center text-sm text-sun-dark">
              No model fits all of that. Drop a need above, or describe the task another way.
            </div>
          ) : (
            <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((r, i) => (
                <li key={r.model.id} className="flex flex-col gap-2">
                  <div className="relative flex flex-1 flex-col [&>article]:flex-1">
                    <span className="absolute -left-2 -top-2 z-10 grid h-6 w-6 place-items-center rounded-full bg-sun-dark font-mono text-[11px] font-bold text-sun-bg">{i + 1}</span>
                    {renderCard(r.model, list)}
                  </div>
                  {r.reasons.length > 0 && (
                    <ul className="space-y-0.5 px-1 text-[11px] text-sun-muted">
                      {r.reasons.map((why) => (
                        <li key={why} className="flex gap-1.5"><span className="text-sun-orange">✓</span>{why}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          )}
          <p className="text-[11px] text-sun-muted">
            The shortlist comes from keyword rules and benchmark, price and context data, worked out in your browser. It is a starting point: open a model for its details, or tick a few to compare them side by side.
          </p>
        </>
      )}
    </section>
  );
}
