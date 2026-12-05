"use client";

import { useState } from "react";
import data from "@/data/benchmarks.json";
import { cn } from "@/lib/utils";

const CATEGORIES = [...new Set(data.catalog.map((b) => b.category))];
const asOf = new Date(data.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function Benchmarks({ onModel }: { onModel: (id: string, ids: string[]) => void }) {
  const [category, setCategory] = useState(CATEGORIES[0]);
  return (
    <section aria-label="Benchmarks">
      <p className="text-xs text-sun-muted mb-3">
        Top 10 per benchmark, grouped by what it checks. Independent data from{" "}
        <a className="underline" href="https://epoch.ai/benchmarks" target="_blank" rel="noopener noreferrer">Epoch AI</a> (CC BY 4.0), as of {asOf}.
        Scores from different benchmarks are not comparable with each other.
      </p>
      <div role="tablist" aria-label="Benchmark categories" className="mb-4 flex flex-wrap gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={category === c}
            onClick={() => setCategory(c)}
            className={cn("rounded-full border px-3 py-1 text-xs font-semibold", category === c ? "bg-sun-yellow border-sun-yellow text-zinc-900" : "border-sun-yellow-bdr text-sun-dark hover:bg-sun-yellow-dim")}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.catalog.filter((b) => b.category === category).map((b) => {
          const ids = b.top.flatMap((r) => ("id" in r && r.id ? [r.id as string] : []));
          const max = b.top[0]?.score || 1;
          return (
            <article key={b.name} className="rounded-2xl border border-sun-yellow-bdr bg-sun-surface p-4">
              <h2 className="text-sm font-bold text-sun-dark">{b.name}</h2>
              <p className="text-xs text-sun-muted mt-0.5">{b.what}</p>
              <p className="text-[10px] text-sun-muted mt-0.5 mb-2">{b.tested} models tested{b.unit === "%" ? "" : ` · score in ${b.unit}`}</p>
              <ol className="space-y-1">
                {b.top.map((r, i) => {
                  const id = "id" in r ? (r.id as string | undefined) : undefined;
                  return (
                    <li key={`${r.label}-${i}`}>
                      <button
                        disabled={!id}
                        onClick={() => id && onModel(id, ids)}
                        title={id ? "Open model details" : "Not in the current model list"}
                        className="w-full rounded-lg px-1.5 py-1 text-left text-xs enabled:hover:bg-sun-yellow-dim"
                      >
                        <span className="flex items-baseline gap-2">
                          <span className="w-4 text-sun-muted tabular-nums">{i + 1}</span>
                          <span className={cn("min-w-0 flex-1 truncate font-semibold text-sun-dark", id && "underline decoration-sun-yellow underline-offset-2")}>{r.label}</span>
                          <span className="truncate max-w-[35%] text-[10px] text-sun-muted">{r.org}</span>
                          <span className="font-bold text-sun-dark tabular-nums">{r.score}{b.unit === "%" ? "%" : ""}</span>
                        </span>
                        <span className="mt-1 ml-6 block h-1 rounded-full bg-sun-yellow-dim overflow-hidden">
                          <span className="block h-full bg-sun-yellow" style={{ width: `${Math.max(2, (r.score / max) * 100)}%` }} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </article>
          );
        })}
      </div>
    </section>
  );
}
