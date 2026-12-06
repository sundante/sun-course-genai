"use client";

import { useMemo, useState } from "react";
import {
  Sparkles, X, ArrowLeft, Check, MessageSquare, Receipt, Server, Telescope, Workflow, Code, Wrench, Brain, Sigma, BookOpen, ImageIcon, Mic, Film, FileText, Palette, LockOpen, Gift, Coins, Zap, Ruler, Trophy,
} from "lucide-react";
import {
  AGENT_KITS, LOCAL_MAX_PARAMS, NEED_LABEL, NEED_TEST, NO_FILTERS, countFilters, detectNeeds, findModels, type FindFilters, type NeedKey,
} from "@/lib/models/match";
import { ACCESS_LABEL, hostName, providerName, type Access, type BenchKey, type Model } from "@/lib/models/normalize";
import { cn } from "@/lib/utils";
import { MenuHeading, MenuItem, MobileMenu } from "./Menu";

export type FindAsk = { query: string; needs: NeedKey[] } | null;

// Task types, grouped like Hugging Face's task list; each one is a need the matcher already knows
const TASK_GROUPS: [string, [NeedKey, string, React.ComponentType<{ className?: string }>][]][] = [
  ["Tasks", [["coding", "Coding", Code], ["agents", "Tool use & agents", Wrench], ["reasoning", "Reasoning", Brain], ["math", "Math", Sigma], ["knowledge", "Facts & knowledge", BookOpen]]],
  ["Inputs & outputs", [["vision", "Image to text", ImageIcon], ["audio", "Speech & audio", Mic], ["video", "Video understanding", Film], ["files", "Documents (PDF)", FileText], ["imagegen", "Text to image", Palette]]],
  ["Requirements", [["open", "Open weights", LockOpen], ["free", "Free tier", Gift], ["cheap", "Low cost", Coins], ["fast", "Fast", Zap], ["long", "Long context", Ruler], ["best", "Most capable", Trophy]]],
];
const BENCH_NEED = new Set<NeedKey>(["coding", "agents", "reasoning", "math", "knowledge"]);

const field = "w-full rounded-md border border-glass-card-border bg-sun-surface px-2 py-1.5 text-xs text-sun-dark focus:outline-none focus:border-sun-orange";
const PRICES = [[0, "Any price"], [0.1, "Up to $0.10"], [0.5, "Up to $0.50"], [1, "Up to $1"], [3, "Up to $3"], [10, "Up to $10"]] as const;
const CONTEXTS = [[0, "Any context"], [128_000, "128K+ tokens"], [200_000, "200K+ tokens"], [1_000_000, "1M+ tokens"]] as const;
const WITHIN = [[0, "Any time"], [30, "Last 30 days"], [90, "Last 3 months"], [365, "Last year"]] as const;

// Result order and size, local to the finder (not filters: they don't narrow the pool)
const SORTS = [["best", "Best match"], ["cheapest", "Cheapest"], ["newest", "Newest"], ["context", "Longest context"], ["size", "Biggest"]] as const;
type SortKey = (typeof SORTS)[number][0];
const LIMITS = [[9, "9 models"], [18, "18 models"], [30, "30 models"]] as const;
const nullsLast = (v: number | null, dir: 1 | -1) => (v === null ? Infinity : dir * v);
const SORT_FN: Record<SortKey, ((a: Model, b: Model) => number) | null> = {
  best: null,
  cheapest: (a, b) => nullsLast(a.priceIn, 1) - nullsLast(b.priceIn, 1),
  newest: (a, b) => b.created - a.created,
  context: (a, b) => nullsLast(a.context, -1) - nullsLast(b.context, -1),
  size: (a, b) => nullsLast(a.params, -1) - nullsLast(b.params, -1),
};

/** One labelled dropdown in the search card */
function Pick<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <label className="block min-w-0">
      <span className="block pb-1 text-[11px] font-semibold text-sun-muted">{label}</span>
      <select
        value={String(value)}
        onChange={(e) => onChange(options.find(([v]) => String(v) === e.target.value)![0])}
        className={field}
      >
        {options.map(([v, l]) => <option key={String(v)} value={String(v)}>{l}</option>)}
      </select>
    </label>
  );
}

/** Filters that narrow the shortlist, plus order and size; shown in the search card once there is an ask */
function FilterBar({ models, filters, setFilters, sort, setSort, limit, setLimit }: {
  models: Model[];
  filters: FindFilters;
  setFilters: (f: FindFilters) => void;
  sort: SortKey;
  setSort: (s: SortKey) => void;
  limit: number;
  setLimit: (n: number) => void;
}) {
  const set = <K extends keyof FindFilters>(k: K, v: FindFilters[K]) => setFilters({ ...filters, [k]: v });
  const { hosts, labs } = useMemo(() => {
    const count = (keys: string[]) => {
      const c = new Map<string, number>();
      for (const k of keys) c.set(k, (c.get(k) ?? 0) + 1);
      return [...c].sort((a, b) => b[1] - a[1]);
    };
    return { hosts: count(models.flatMap((m) => m.hosts ?? [])), labs: count(models.map((m) => m.provider)) };
  }, [models]);
  const n = countFilters(filters);
  const toggles: [keyof FindFilters, string, string][] = [
    ["tools", "Tool calling", "Calls functions and APIs"],
    ["structured", "Structured output", "Answers in a JSON schema"],
    ["reasoning", "Reasoning mode", "Thinks before answering"],
    ["weights", "Weights published", "Download and run it yourself"],
    ["local", "Fits one GPU", `Open, ${LOCAL_MAX_PARAMS / 1e9}B params or fewer`],
  ];
  return (
    <div className="mt-4 border-t border-glass-card-border pt-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-sun-subtle">Refine{n ? ` · ${n} filter${n === 1 ? "" : "s"} on` : ""}</span>
        {n > 0 && <button onClick={() => setFilters(NO_FILTERS)} className="ml-auto text-xs font-semibold text-sun-dark hover:text-sun-amber">Reset filters ✕</button>}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3 xl:grid-cols-5">
        <Pick
          label="Access"
          value={filters.access}
          options={[["all", "Paid and open"], ...(["paid", "open-weight", "open-source"] as Access[]).map((a) => [a, ACCESS_LABEL[a]] as const)]}
          onChange={(v) => set("access", v)}
        />
        <Pick label="Platform" value={filters.host} options={[["", "Anywhere"], ...hosts.map(([h, c]) => [h, `${hostName(h)} (${c})`] as const)]} onChange={(v) => set("host", v)} />
        <Pick label="Agent kit (ADK)" value={filters.kit} options={[["", "No preference"], ...AGENT_KITS.map(([k, l]) => [k, l] as const)]} onChange={(v) => set("kit", v)} />
        <Pick label="Lab" value={filters.lab} options={[["", "Any lab"], ...labs.map(([l, c]) => [l, `${providerName(l)} (${c})`] as const)]} onChange={(v) => set("lab", v)} />
        <Pick label="Input price / 1M" value={filters.maxPrice} options={PRICES} onChange={(v) => set("maxPrice", v)} />
        <Pick label="Context window" value={filters.minContext} options={CONTEXTS} onChange={(v) => set("minContext", v)} />
        <Pick label="Released" value={filters.within} options={WITHIN} onChange={(v) => set("within", v)} />
        <Pick label="Sort by" value={sort} options={SORTS} onChange={setSort} />
        <Pick label="Show" value={limit} options={LIMITS} onChange={setLimit} />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Features">
        {toggles.map(([k, label, title]) => {
          const on = filters[k] === true;
          return (
            <button
              key={k}
              aria-pressed={on}
              title={title}
              onClick={() => set(k, !on as FindFilters[typeof k])}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                on ? "border-sun-orange bg-sun-yellow-dim text-sun-dark" : "border-glass-card-border text-sun-dark hover:bg-sun-dark/5",
              )}
            >
              <span className={cn("grid h-3.5 w-3.5 place-items-center rounded border", on ? "border-sun-orange bg-sun-orange text-white" : "border-glass-card-border")}>
                {on && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
              </span>
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Task types to pick from; combine several. Counts: models that qualify (or, for skills, that have a score). */
export function FinderMenu({ models, asked, onToggle, onClear }: { models: Model[]; asked: FindAsk; onToggle: (k: NeedKey) => void; onClear: () => void }) {
  const counts = useMemo(() => {
    const c: Partial<Record<NeedKey, number>> = {};
    for (const [, items] of TASK_GROUPS) for (const [k] of items) {
      const test = NEED_TEST[k];
      if (test) c[k] = models.filter(test).length;
      else if (BENCH_NEED.has(k)) c[k] = models.filter((m) => m.bench?.[k as BenchKey] !== undefined).length;
    }
    return c;
  }, [models]);
  const picked = asked?.needs ?? [];
  return (
    <nav aria-label="Task types" className="space-y-0.5">
      {TASK_GROUPS.map(([group, items]) => (
        <div key={group}>
          <MenuHeading>{group}</MenuHeading>
          {items.map(([k, label, icon]) => (
            <MenuItem key={k} label={label} icon={icon} count={counts[k]} pressed={picked.includes(k)} onClick={() => onToggle(k)} />
          ))}
        </div>
      ))}
      {picked.length > 0 && (
        <button onClick={onClear} className="mt-2 ml-2.5 text-xs font-semibold text-sun-dark hover:text-sun-amber">Clear task types ✕</button>
      )}
    </nav>
  );
}

// Landing page: common use cases, each a ready-made description; their top picks are worked out live
const USE_CASES: [string, React.ComponentType<{ className?: string }>, string][] = [
  ["Coding agent", Code, "A coding agent that fixes bugs across a large codebase"],
  ["Customer-support chatbot", MessageSquare, "Fast, low cost customer-support chatbot"],
  ["Invoices & receipts", Receipt, "Extract totals from scanned invoices and receipts, cheaply"],
  ["Private, self-hosted", Server, "Self-host a private model on our own GPUs"],
  ["Long documents", BookOpen, "Summarise long contracts and whole books"],
  ["Deep research", Telescope, "Deep research and complex reasoning where accuracy matters"],
  ["Math & science", Sigma, "Solve math proofs and science problems"],
  ["Meeting notes", Mic, "Transcribe meeting recordings and summarise them"],
  ["Video Q&A", Film, "Answer questions about videos"],
  ["Logos & illustrations", Palette, "Generate logos and illustrations"],
  ["Workflow automation", Workflow, "Automate multi-step workflows with tools and APIs"],
  ["Free to start", Gift, "A free model for a side project"],
];
const shortName = (m: Model) => m.name.replace(/^[^:]+:\s*/, "");

function UseCases({ models, onPick }: { models: Model[]; onPick: (q: string) => void }) {
  const picks = useMemo(() => USE_CASES.map(([, , q]) => ({ needs: detectNeeds(q), top: findModels(q, models, { limit: 3 }).map((r) => r.model) })), [models]);
  return (
    <section aria-label="Use cases">
      <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-sun-dark">Start from a use case</h2>
      <p className="mt-0.5 mb-3 text-xs text-sun-muted">Common jobs people pick models for, with today&apos;s top picks for each. Open one for the full shortlist and the reasons.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {USE_CASES.map(([title, Icon, q], i) => (
          <button
            key={title}
            onClick={() => onPick(q)}
            className="group flex flex-col gap-2.5 rounded-2xl border border-glass-card-border bg-sun-surface p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-glass-glow"
          >
            <span className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sun-yellow-dim text-sun-amber"><Icon className="h-4 w-4" /></span>
              <span className="font-display text-[15px] font-semibold tracking-[-0.01em] text-sun-dark">{title}</span>
            </span>
            <span className="text-xs text-sun-muted">&ldquo;{q}&rdquo;</span>
            <span className="flex flex-wrap gap-1">
              {picks[i].needs.map((k) => <span key={k} className="rounded-full bg-sun-yellow-dim px-2 py-0.5 text-[10px] font-semibold text-sun-dark">{NEED_LABEL[k]}</span>)}
            </span>
            <ol className="mt-auto border-t border-glass-card-border pt-2 space-y-0.5">
              {picks[i].top.map((m, j) => (
                <li key={m.id} className="flex items-baseline gap-2 text-xs">
                  <span className="w-3 font-mono text-[10px] text-sun-subtle">{j + 1}</span>
                  <span className="truncate font-semibold text-sun-dark">{shortName(m)}</span>
                  <span className="ml-auto truncate text-[10px] text-sun-muted">{m.name.includes(":") ? m.name.split(":")[0] : m.provider}</span>
                </li>
              ))}
            </ol>
            <span className="text-[11px] font-semibold text-sun-dark group-hover:text-sun-amber">See the shortlist →</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** "Find a model": describe the task in plain words, get a shortlist with the reason for each pick. */
/** The filters that are on, as removable chips */
function filterChips(f: FindFilters): [keyof FindFilters, string][] {
  const chips: [keyof FindFilters, string][] = [];
  if (f.access !== "all") chips.push(["access", ACCESS_LABEL[f.access]]);
  if (f.host) chips.push(["host", `On ${hostName(f.host)}`]);
  if (f.kit) chips.push(["kit", AGENT_KITS.find(([k]) => k === f.kit)?.[1] ?? f.kit]);
  if (f.lab) chips.push(["lab", providerName(f.lab)]);
  if (f.maxPrice) chips.push(["maxPrice", PRICES.find(([v]) => v === f.maxPrice)?.[1] ?? ""]);
  if (f.minContext) chips.push(["minContext", CONTEXTS.find(([v]) => v === f.minContext)?.[1] ?? ""]);
  if (f.within) chips.push(["within", `Released: ${WITHIN.find(([v]) => v === f.within)?.[1] ?? ""}`]);
  if (f.tools) chips.push(["tools", "Tool calling"]);
  if (f.structured) chips.push(["structured", "Structured output"]);
  if (f.reasoning) chips.push(["reasoning", "Reasoning mode"]);
  if (f.weights) chips.push(["weights", "Weights published"]);
  if (f.local) chips.push(["local", "Fits one GPU"]);
  return chips;
}

export function Finder({ models, asked, setAsked, filters, setFilters, menu, renderCard }: {
  models: Model[];
  asked: FindAsk;
  setAsked: (a: FindAsk) => void;
  filters: FindFilters;
  setFilters: (f: FindFilters) => void;
  /** the task menu, shown folded above the finder on phones */
  menu: React.ReactNode;
  renderCard: (m: Model, list: Model[]) => React.ReactNode;
}) {
  const [text, setText] = useState(asked?.query ?? "");
  const [sort, setSort] = useState<SortKey>("best");
  const [limit, setLimit] = useState(9);

  const filtering = countFilters(filters) > 0;
  const showing = !!asked || filtering;
  const results = useMemo(
    () => {
      if (!showing) return [];
      // Other orders re-sort the 30 best matches, so "Cheapest" means the cheapest good fit, not any match
      const all = findModels(asked?.query ?? "", models, { needs: asked?.needs ?? [], filters, limit: SORT_FN[sort] ? 30 : limit });
      const by = SORT_FN[sort];
      return (by ? [...all].sort((a, b) => by(a.model, b.model)) : all).slice(0, limit);
    },
    [showing, asked, filters, models, sort, limit],
  );
  const list = results.map((r) => r.model);

  const ask = (q: string) => {
    const query = q.trim();
    if (!query) return;
    setText(query);
    setAsked({ query, needs: detectNeeds(query) });
  };

  return (
    <section aria-label="Find a model" className="space-y-5">
      <MobileMenu title="Task types">{menu}</MobileMenu>
      <div className="rounded-2xl border border-glass-card-border bg-sun-surface p-4 sm:p-5 shadow-glass-sm">
        <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-sun-dark">Find a model for your task</h2>
        <p className="mt-0.5 text-xs text-sun-muted">
          Describe the problem you are solving or the task you want done, in plain words, or pick task types from the menu. The hub reads what the task needs and shortlists models.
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
        {showing && <FilterBar models={models} filters={filters} setFilters={setFilters} sort={sort} setSort={setSort} limit={limit} setLimit={setLimit} />}
      </div>

      {!showing && <UseCases models={models} onPick={ask} />}

      {showing && (
        <>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              onClick={() => {
                setAsked(null);
                setFilters(NO_FILTERS);
                setText("");
              }}
              className="mr-2 inline-flex items-center gap-1 rounded-full border border-glass-card-border px-2.5 py-1 font-semibold text-sun-dark hover:bg-sun-dark/5"
            >
              <ArrowLeft className="h-3 w-3" /> Use cases
            </button>
            <span className="text-sun-muted mr-1">
              {!asked ? "Models matching:" : !asked.needs.length ? (asked.query ? "No specific needs spotted, matching on words only." : "") : asked.query ? "Reading this as:" : "Models for:"}
            </span>
            {asked?.needs.map((k) => (
              <span key={k} className="inline-flex items-center gap-1 rounded-full bg-sun-yellow-dim px-2.5 py-1 font-semibold text-sun-dark">
                {NEED_LABEL[k]}
                <button
                  onClick={() => {
                    const needs = asked.needs.filter((n) => n !== k);
                    setAsked(needs.length || asked.query ? { ...asked, needs } : null);
                  }}
                  aria-label={`Drop "${NEED_LABEL[k]}"`}
                  title="Not what I meant - drop it"
                  className="text-sun-muted hover:text-sun-dark"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {filterChips(filters).map(([k, label]) => (
              <span key={k} className="inline-flex items-center gap-1 rounded-full border border-glass-card-border bg-sun-surface px-2.5 py-1 font-semibold text-sun-dark">
                {label}
                <button onClick={() => setFilters({ ...filters, [k]: NO_FILTERS[k] })} aria-label={`Remove filter "${label}"`} className="text-sun-muted hover:text-sun-dark">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          {results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-glass-card-border p-10 text-center text-sm text-sun-dark">
              No model fits all of that. Drop a need or a filter above, or describe the task another way.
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
