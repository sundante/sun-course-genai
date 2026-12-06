"use client";

import GithubSlugger from "github-slugger";
import { BookOpen, Brain, Code, Eye, Ruler, ShieldCheck, Sigma, Wrench } from "lucide-react";
import data from "@/data/benchmarks.json";
import { cn } from "@/lib/utils";
import { MenuHeading, MenuItem } from "./Menu";

export const BENCH_CATEGORIES = [...new Set(data.catalog.map((b) => b.category))];
const asOf = new Date(data.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Coding: Code, "Agents & tool use": Wrench, Reasoning: Brain, Math: Sigma, "Knowledge & facts": BookOpen, Multimodal: Eye, "Long context": Ruler, Security: ShieldCheck,
};
const slugger = new GithubSlugger();
const anchor = Object.fromEntries(data.catalog.map((b) => [b.name, `bench-${slugger.slug(b.name)}`]));

/** Skills to browse by; the open one lists its benchmarks as jump links */
export function BenchmarksMenu({ category, setCategory }: { category: string; setCategory: (c: string) => void }) {
  return (
    <nav aria-label="Benchmark skills" className="space-y-0.5">
      <MenuHeading>By skill · {data.catalog.length} benchmarks</MenuHeading>
      {BENCH_CATEGORIES.map((c) => {
        const list = data.catalog.filter((b) => b.category === c);
        return (
          <div key={c}>
            <MenuItem
              label={c}
              icon={ICONS[c]}
              sub={`Leader: ${list[0].top[0]?.label ?? "-"}`}
              count={list.length}
              active={category === c}
              onClick={() => setCategory(c)}
            />
            {category === c && (
              <ul className="ml-7 my-1 border-l border-glass-card-border">
                {list.map((b) => (
                  <li key={b.name}>
                    {/* Scroll only: the URL hash keeps naming the section (#benchmarks) */}
                    <button
                      onClick={() => document.getElementById(anchor[b.name])?.scrollIntoView({ behavior: "smooth", block: "start" })}
                      className="block w-full truncate pl-3 py-1 text-left text-xs text-sun-muted hover:text-sun-dark"
                    >
                      {b.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

export function Benchmarks({ category, setCategory, onModel }: { category: string; setCategory: (c: string) => void; onModel: (id: string, ids: string[]) => void }) {
  return (
    <section aria-label="Benchmarks">
      <p className="text-xs text-sun-muted mb-3">
        Top 10 per benchmark, grouped by what it checks. Independent data from{" "}
        <a className="underline" href="https://epoch.ai/benchmarks" target="_blank" rel="noopener noreferrer">Epoch AI</a> (CC BY 4.0), as of {asOf}.
        Scores from different benchmarks are not comparable with each other.
      </p>
      {/* Phones and tablets; the left menu takes over from lg */}
      <div role="tablist" aria-label="Benchmark categories" className="mb-4 flex flex-wrap gap-1.5 lg:hidden">
        {BENCH_CATEGORIES.map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={category === c}
            onClick={() => setCategory(c)}
            className={cn("rounded-full border px-3 py-1 text-xs font-semibold", category === c ? "bg-sun-dark border-sun-dark text-sun-bg" : "border-glass-card-border text-sun-dark hover:bg-sun-dark/5")}
          >
            {c}
          </button>
        ))}
      </div>
      <h2 className="hidden lg:block font-display text-lg font-semibold tracking-[-0.01em] text-sun-dark mb-3">{category}</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.catalog.filter((b) => b.category === category).map((b) => {
          const ids = b.top.flatMap((r) => ("id" in r && r.id ? [r.id as string] : []));
          const max = b.top[0]?.score || 1;
          return (
            <article key={b.name} id={anchor[b.name]} className="scroll-mt-24 rounded-2xl border border-glass-card-border bg-sun-surface p-4">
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
