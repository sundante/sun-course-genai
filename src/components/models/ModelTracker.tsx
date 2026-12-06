"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  RefreshCw, Search as SearchIcon, X, Brain, Eye, Gift, AudioLines, ImageIcon, ChevronLeft, ChevronRight,
  LayoutGrid, GalleryHorizontal, SlidersHorizontal, ExternalLink, Sparkles, BarChart3, Check, Star, Undo2,
  ArrowUpDown, LayoutDashboard,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  SECTIONS, addLab, countFavourites, defaultFavourites, emptyFavourites, isFavourite, labSections, parseFavourites, rankLabs, removeLabs,
  type Favourites,
} from "@/lib/models/favourites";
import seedData from "@/data/models-seed.json";
import { BENCH_CATEGORIES, Benchmarks, BenchmarksMenu } from "./Benchmarks";
import { Finder, FinderMenu, type FindAsk } from "./Finder";
import { News, NewsMenu, SOURCE_KEYS, useNewsFeeds, type SourceKey } from "./News";
import { NO_FILTERS, type FindFilters, type NeedKey } from "@/lib/models/match";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  ACCESS_LABEL, BENCHMARKS, TIER_LABEL, OPENROUTER_URL, hfUrl, mergeModels, normalizeOpenRouter, parseHf, providerName, withHf,
  type Access, type BenchKey, type HfInfo, type Model, type Seed, type Tier,
} from "@/lib/models/normalize";

const seed = seedData as Seed;
const CACHE_KEY = "models-cache"; // { checkedAt, models }
const HF_KEY = "models-hf"; // { [modelId]: { license, params } }
const DASH_KEY = "models-dash-open"; // the viewer's last open / close choice
const FAV_KEY = "models-favourites"; // favourite labs per access section
const LAB_VIEW_KEY = "models-lab-view"; // "all" | "favourites"
const NEWS_KEY = "models-news-sources"; // news sources switched on
const TABS = [["models", "Models"], ["find", "Find a model"], ["benchmarks", "Benchmarks"], ["news", "News"]] as const;
type TabKey = (typeof TABS)[number][0];
const SEEN_KEY = "models-last-seen"; // newest `created` the visitor has already seen
const DAY = 86400;
const MAX_COMPARE = 6;
const ROW_MAX = 12; // cards per lab row on "All labs"; the rest behind View all, keeps the page DOM small

type Status = { state: "checking" } | { state: "ok"; at: number } | { state: "failed"; at: number };

const readJson = <T,>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
};
const writeJson = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage full or blocked - the page still works */ }
};

// ---------- formatting (UTC + fixed locale so server render and browser agree) ----------
const fmtDate = (s: number) =>
  new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmtTokens = (n: number | null) =>
  n === null ? "-" : n >= 1e6 ? `${+(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n);
const fmtParams = (n: number | null) =>
  n === null ? "-" : n >= 1e12 ? `${+(n / 1e12).toFixed(2)}T` : n >= 1e9 ? `${+(n / 1e9).toFixed(1)}B` : `${Math.round(n / 1e6)}M`;
const fmtCount = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}K` : String(n));
const fmtPrice = (n: number | null) => (n === null ? "-" : n === 0 ? "Free" : `$${n < 1 ? +n.toFixed(3) : +n.toFixed(2)}`);
const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};
/** "Qwen: Qwen4 35B" -> "Qwen4 35B" - the lab is shown separately */
const shortName = (m: Model) => m.name.replace(/^[^:]+:\s*/, "");
const monogram = (key: string) => {
  const words = providerName(key).replace(/\(.*\)/, "").trim().split(/[\s.-]+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
};

// ---------- sorting ----------
const nullsLast = (get: (m: Model) => number | null, dir: 1 | -1) => (a: Model, b: Model) => {
  const x = get(a), y = get(b);
  if (x === null || y === null) return x === y ? b.created - a.created : x === null ? 1 : -1;
  return (x - y) * dir || b.created - a.created;
};
type SortDef = {
  key: string;
  label: string;
  group: string;
  cmp: (a: Model, b: Model) => number;
  /** what the card highlights while this sort is active */
  metric?: (m: Model) => string | null;
};
const benchMetric = (k: BenchKey, label: string) => (m: Model) => (m.bench?.[k] != null ? `${label}: ${m.bench[k]}%` : null);
const SORTS: SortDef[] = [
  { key: "size", group: "Size & date", label: "Size: largest first", cmp: nullsLast((m) => m.params, -1) },
  { key: "size-asc", group: "Size & date", label: "Size: smallest first", cmp: nullsLast((m) => m.params, 1) },
  { key: "newest", group: "Size & date", label: "Newest first", cmp: (a, b) => b.created - a.created },
  { key: "oldest", group: "Size & date", label: "Oldest first", cmp: (a, b) => a.created - b.created },
  ...BENCHMARKS.map((b) => ({
    key: `bench-${b.key}`,
    group: "Best at (Epoch AI benchmarks)",
    label: `${b.label} - ${b.bench}`,
    cmp: nullsLast((m) => m.bench?.[b.key] ?? null, -1),
    metric: benchMetric(b.key, b.label),
  })),
  { key: "context", group: "Specs & price", label: "Largest context", cmp: nullsLast((m) => m.context, -1) },
  { key: "output", group: "Specs & price", label: "Longest output", cmp: nullsLast((m) => m.maxOutput, -1) },
  { key: "cheapest", group: "Specs & price", label: "Cheapest input", cmp: nullsLast((m) => m.priceIn, 1) },
  { key: "priciest", group: "Specs & price", label: "Most expensive", cmp: nullsLast((m) => m.priceOut, -1) },
  {
    key: "downloads", group: "Popularity (open models)", label: "Most downloaded (Hugging Face)",
    cmp: nullsLast((m) => m.downloads ?? null, -1),
    metric: (m) => (m.downloads ? `${fmtCount(m.downloads)} downloads / month` : null),
  },
  {
    key: "likes", group: "Popularity (open models)", label: "Most liked (Hugging Face)",
    cmp: nullsLast((m) => m.likes ?? null, -1),
    metric: (m) => (m.likes ? `${fmtCount(m.likes)} likes` : null),
  },
  { key: "name", group: "Name", label: "Name A-Z", cmp: (a, b) => shortName(a).localeCompare(shortName(b)) },
];
const SORT_GROUPS = [...new Set(SORTS.map((s) => s.group))];

const LAB_SORTS = [
  { key: "latest", label: "Latest release" },
  { key: "name", label: "Name A-Z" },
  { key: "models", label: "Most models" },
  { key: "active", label: "Most active (90 days)" },
  { key: "bench", label: "Top benchmark score" },
  { key: "downloads", label: "Most downloaded" },
] as const;
type LabSort = (typeof LAB_SORTS)[number]["key"];

// ---------- shared styles ----------
const ACCESS_STYLE: Record<Access, { badge: string; stripe: string }> = {
  paid: { badge: "bg-sun-coral-dim text-sun-coral-text border-sun-coral-bdr", stripe: "bg-sun-coral" },
  "open-weight": { badge: "bg-sun-yellow-dim text-sun-amber border-glass-card-border", stripe: "bg-sun-yellow" },
  "open-source": {
    badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    stripe: "bg-emerald-500",
  },
};
const pill = (active: boolean) =>
  cn(
    "rounded-full border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap",
    active ? "bg-sun-dark text-sun-bg border-sun-dark" : "bg-sun-surface text-sun-dark border-glass-card-border hover:bg-sun-dark/5",
  );
const field = "rounded-md border border-glass-card-border bg-sun-surface px-2.5 py-1.5 text-xs text-sun-dark focus:outline-none focus:border-sun-orange";

function AccessBadge({ access }: { access: Access }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap", ACCESS_STYLE[access].badge)}>
      {ACCESS_LABEL[access]}
    </span>
  );
}

function Monogram({ lab, size = "md" }: { lab: string; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex items-center justify-center rounded-lg bg-sun-yellow-dim border border-glass-card-border font-bold text-sun-amber shrink-0",
        size === "sm" && "h-6 w-6 text-[10px]",
        size === "md" && "h-8 w-8 text-xs",
        size === "lg" && "h-12 w-12 text-base",
      )}
    >
      {monogram(lab)}
    </span>
  );
}

function Capabilities({ m, labels = false }: { m: Model; labels?: boolean }) {
  const caps = [
    m.reasoning && { icon: Brain, label: "Reasoning" },
    m.input.includes("image") && { icon: Eye, label: "Vision" },
    (m.input.includes("audio") || m.output.includes("audio")) && { icon: AudioLines, label: "Audio" },
    m.output.includes("image") && { icon: ImageIcon, label: "Makes images" },
    m.free && { icon: Gift, label: "Free tier" },
  ].filter(Boolean) as { icon: typeof Brain; label: string }[];
  if (!caps.length) return labels ? <span className="text-xs text-sun-muted">Text only</span> : null;
  return (
    <span className={cn("inline-flex flex-wrap items-center text-sun-muted", labels ? "gap-2" : "gap-1.5")}>
      {caps.map(({ icon: Icon, label }) =>
        labels ? (
          <span key={label} className="inline-flex items-center gap-1 rounded-full border border-glass-card-border px-2 py-0.5 text-[11px] text-sun-dark">
            <Icon className="h-3 w-3" /> {label}
          </span>
        ) : (
          <span key={label} title={label}>
            <Icon className="h-3.5 w-3.5" />
          </span>
        ),
      )}
    </span>
  );
}

/** Context window as a bar on a log scale from 4K to the largest window tracked */
function ContextMeter({ context, max }: { context: number | null; max: number }) {
  const lo = Math.log(4096);
  const pct = context ? Math.min(1, Math.max(0.04, (Math.log(context) - lo) / (Math.log(max) - lo))) : 0;
  return (
    <div className="h-1.5 rounded-full bg-sun-yellow-dim overflow-hidden" title={`Context: ${fmtTokens(context)} tokens`}>
      <div className="h-full rounded-full bg-sun-yellow" style={{ width: `${pct * 100}%` }} />
    </div>
  );
}

// ---------- links out to the model's source pages ----------
function SourceLinks({ m }: { m: Model }) {
  const links = [["OpenRouter", `https://openrouter.ai/${m.id}`], ...(m.hf ? [["Hugging Face", `https://huggingface.co/${m.hf}`]] : [])];
  return links.map(([label, href]) => (
    <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${shortName(m)} on ${label}`} title={`Open on ${label}`} className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full border border-glass-card-border px-2.5 text-[11px] font-semibold text-sun-dark hover:bg-sun-yellow-dim">
      {label} <ExternalLink className="h-3 w-3" />
    </a>
  ));
}

// ---------- model card ----------
interface CardProps {
  m: Model;
  isNew: boolean;
  maxContext: number;
  comparing: boolean;
  compareFull: boolean;
  onOpen: (id: string) => void;
  onCompare: (id: string) => void;
  showLab?: boolean;
  metric?: string | null;
  className?: string;
}

function ModelCard({ m, isNew, maxContext, comparing, compareFull, onOpen, onCompare, showLab = true, metric, className }: CardProps) {
  return (
    <article
      className={cn(
        "group relative flex flex-col rounded-2xl border bg-sun-surface overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-glass-glow",
        comparing ? "border-sun-yellow ring-2 ring-sun-yellow" : "border-glass-card-border",
        className,
      )}
    >
      <div className={cn("h-1", ACCESS_STYLE[m.access].stripe)} />
      <div className="flex flex-col gap-3 p-4 flex-1">
        {/* Quick actions, top right; above the whole-card open button */}
        <div className="relative z-10 -mt-1.5 -mr-1.5 -mb-1 flex items-center justify-end gap-1.5">
          <SourceLinks m={m} />
          <button
            onClick={() => onCompare(m.id)}
            aria-pressed={comparing}
            aria-label={`Select ${shortName(m)} to compare`}
            disabled={compareFull && !comparing}
            title={compareFull && !comparing ? `Compare holds up to ${MAX_COMPARE} models` : comparing ? "Selected for compare" : "Select to compare"}
            className={cn(
              "grid h-7 w-7 place-items-center rounded-full border-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
              comparing ? "bg-sun-yellow border-sun-yellow text-zinc-900" : "bg-sun-surface border-glass-card-border text-sun-muted/40 hover:border-sun-yellow hover:text-sun-dark",
            )}
          >
            <Check className="h-4 w-4" strokeWidth={3} />
          </button>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-sun-muted">
          {showLab && <Monogram lab={m.provider} size="sm" />}
          <span className="truncate">{showLab ? providerName(m.provider) : TIER_LABEL[m.tier]}</span>
          <span className="ml-auto whitespace-nowrap">{fmtDate(m.created)}</span>
        </div>

        <div>
          <h3 className="text-base font-bold leading-snug text-sun-dark line-clamp-2 min-h-[2.75rem]">
            {/* Whole-card click target; the tick sits above it */}
            <button onClick={() => onOpen(m.id)} className="text-left after:absolute after:inset-0 focus:outline-none focus-visible:underline">
              {shortName(m)}
            </button>
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {isNew && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sun-coral text-white px-2 py-0.5 text-[10px] font-bold">
                <Sparkles className="h-2.5 w-2.5" /> NEW
              </span>
            )}
            <AccessBadge access={m.access} />
            {showLab && <span className="text-[10px] font-semibold text-sun-muted">{TIER_LABEL[m.tier]}</span>}
          </div>
        </div>

        {metric !== undefined && (
          <div className={cn("flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold", metric ? "bg-sun-yellow-dim text-sun-amber" : "text-sun-muted border border-dashed border-glass-card-border")}>
            <BarChart3 className="h-3.5 w-3.5 shrink-0" /> {metric ?? "No score published"}
          </div>
        )}
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
          {[
            ["Context", fmtTokens(m.context)],
            ["Params", m.activeParams ? `${fmtParams(m.params)} · ${fmtParams(m.activeParams)} act.` : fmtParams(m.params)],
            ["Input / 1M", fmtPrice(m.priceIn)],
            ["Output / 1M", fmtPrice(m.priceOut)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="uppercase tracking-wider text-[9px] font-semibold text-sun-muted">{k}</dt>
              <dd className="font-semibold text-sun-dark truncate">{v}</dd>
            </div>
          ))}
        </dl>
        <ContextMeter context={m.context} max={maxContext} />

        <div className="mt-auto pt-1">
          <Capabilities m={m} />
        </div>
      </div>
    </article>
  );
}

// ---------- carousel: native free scrolling (no snap, it pulls short swipes back) + arrow buttons ----------
function Carousel({ label, children }: { label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: "smooth" });
  const arrow = "hidden sm:flex absolute top-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full border border-glass-card-border bg-sun-surface text-sun-dark shadow-glass-md hover:bg-sun-dark/5 transition-colors";
  return (
    <div className="relative">
      <div
        ref={ref}
        role="region"
        aria-label={label}
        className="flex gap-4 overflow-x-auto overscroll-x-contain px-1 pt-1 pb-3 [scrollbar-width:thin]"
      >
        {children}
      </div>
      <button onClick={() => scroll(-1)} aria-label={`Scroll ${label} left`} className={cn(arrow, "-left-3")}>
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button onClick={() => scroll(1)} aria-label={`Scroll ${label} right`} className={cn(arrow, "-right-3")}>
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

const SLIDE = "shrink-0 w-[272px] sm:w-[288px]";

// ---------- lab sidebar ----------
interface LabStat {
  key: string;
  total: number;
  matches: number;
  newest: number;
  recent: number; // releases in the last 90 days
  fresh: number; // new since last visit
  downloads: number;
  topBench: number | null;
}

function labSubline(l: LabStat, sort: LabSort, benchLabel: string) {
  if (sort === "models") return `${l.total} model${l.total === 1 ? "" : "s"}`;
  if (sort === "active") return `${l.recent} release${l.recent === 1 ? "" : "s"} in 90 days`;
  if (sort === "bench") return l.topBench === null ? "Not benchmarked" : `Best ${benchLabel}: ${l.topBench}%`;
  if (sort === "downloads") return l.downloads ? `${fmtCount(l.downloads)} downloads / mo` : "No open weights";
  return `Latest ${fmtDate(l.newest)}`;
}

interface LabNavProps {
  labs: LabStat[];
  lab: string;
  setLab: (k: string) => void;
  totalMatches: number;
  labSort: LabSort;
  setLabSort: (s: LabSort) => void;
  labQuery: string;
  setLabQuery: (q: string) => void;
  benchLabel: string;
  favs: Favourites;
  labView: "all" | "favourites";
  onLabView: (v: "all" | "favourites") => void;
  onStar: (lab: string) => void;
}

/** A compact one-row choice: the selected option slides into a dark pill. Used for every menu group. */
function Segmented<T extends string>({ label, value, options, onChange, className, cols }: {
  label: string;
  value: T | null;
  options: { value: T; label: React.ReactNode; title?: string }[];
  onChange: (v: T) => void;
  className?: string;
  /** set for a grid of this many columns (rounded box); default is one row */
  cols?: 2;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn(
        "grid border border-glass-card-border bg-sun-surface p-0.5",
        cols === 2 ? "grid-cols-2 gap-0.5 rounded-2xl" : "auto-cols-fr grid-flow-col rounded-full",
        className,
      )}
    >
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={on}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex min-w-0 items-center justify-center gap-1.5 px-2 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors",
              cols === 2 ? "rounded-xl" : "rounded-full",
              on ? "bg-sun-dark text-sun-bg" : "text-sun-muted hover:text-sun-dark",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** One switch for the two lab views; shared by the sidebar and the phone layout */
function LabViewSwitch({ lab, labView, onLabView, allCount, favCount, className }: {
  lab: string; labView: "all" | "favourites"; onLabView: (v: "all" | "favourites") => void; allCount: number; favCount: number; className?: string;
}) {
  return (
    <Segmented
      label="Lab view"
      value={lab === "all" ? labView : null}
      onChange={onLabView}
      className={className}
      options={[
        { value: "all", label: <>All labs <span className="opacity-60">{allCount}</span></> },
        { value: "favourites", label: <><Star className="h-3 w-3 fill-current text-sun-orange" /> Favourites <span className="opacity-60">{favCount}</span></> },
      ]}
    />
  );
}

function LabNav({ labs, lab, setLab, totalMatches, labSort, setLabSort, labQuery, setLabQuery, benchLabel, favs, labView, onLabView, onStar }: LabNavProps) {
  const item = (active: boolean, dim: boolean) =>
    cn(
      "w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors",
      active ? "bg-sun-dark text-sun-bg" : "text-sun-dark hover:bg-sun-dark/5",
      dim && !active && "opacity-40",
    );
  return (
    <nav aria-label="AI labs" className="space-y-0.5">
      <LabViewSwitch lab={lab} labView={labView} onLabView={onLabView} allCount={totalMatches} favCount={countFavourites(favs)} className="mb-2" />
      <div className="flex gap-1.5 pb-2">
        <label className="relative block flex-1 min-w-0">
          <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-sun-muted" />
          <input
            value={labQuery}
            onChange={(e) => setLabQuery(e.target.value)}
            placeholder="Find a lab..."
            aria-label="Search labs"
            className={cn(field, "w-full pl-8")}
          />
          {labQuery && (
            <button onClick={() => setLabQuery("")} aria-label="Clear lab search" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-sun-muted hover:text-sun-dark">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
        <label className="relative shrink-0" title={`Sort labs: ${LAB_SORTS.find((x) => x.key === labSort)!.label}`}>
          <ArrowUpDown className="pointer-events-none absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 text-sun-dark" />
          <select value={labSort} onChange={(e) => setLabSort(e.target.value as LabSort)} aria-label="Sort labs" className={cn(field, "h-full w-9 appearance-none text-transparent")}>
            {LAB_SORTS.map((x) => <option key={x.key} value={x.key} className="text-sun-dark">Labs: {x.label}</option>)}
          </select>
        </label>
      </div>
      <div className="px-2.5 pt-2 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-sun-subtle">
        {labs.length} lab{labs.length === 1 ? "" : "s"} · {LAB_SORTS.find((s) => s.key === labSort)!.label}
      </div>
      {labs.length === 0 && <p className="px-2.5 py-2 text-xs text-sun-muted">No lab matches &quot;{labQuery}&quot;.</p>}
      {labs.map((l) => (
        <div key={l.key} className="group relative">
          <button onClick={() => setLab(l.key)} className={cn(item(lab === l.key, l.matches === 0), "pr-9")} aria-current={lab === l.key}>
            <Monogram lab={l.key} size="sm" />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold truncate">{providerName(l.key)}</span>
              <span className={cn("block text-[10px] truncate", lab === l.key ? "opacity-70" : "text-sun-muted")}>{labSubline(l, labSort, benchLabel)}</span>
            </span>
            {l.fresh > 0 && <span className="h-2 w-2 rounded-full bg-sun-coral shrink-0" title={`${l.fresh} new since your last visit`} />}
            <span className="text-[11px] font-semibold opacity-70">{l.matches}</span>
          </button>
          <StarButton on={isFavourite(favs, l.key)} name={providerName(l.key)} onClick={() => onStar(l.key)} className="absolute right-1.5 top-1/2 -translate-y-1/2" />
        </div>
      ))}
    </nav>
  );
}

/** Toggle a lab in or out of the favourites. Shows on hover, always when it is a favourite. */
function StarButton({ on, name, onClick, className }: { on: boolean; name: string; onClick: () => void; className?: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
      title={on ? "Remove from favourites" : "Add to favourites"}
      className={cn(
        "rounded-full p-1.5 transition-opacity hover:bg-sun-dark/5 focus-visible:opacity-100",
        on ? "text-sun-orange" : "text-sun-subtle opacity-0 group-hover:opacity-100",
        className,
      )}
    >
      <Star className={cn("h-3.5 w-3.5", on && "fill-current")} />
    </button>
  );
}

// ---------- favourites: an in-place alternative to the all-labs rows ----------
interface FavouritesViewProps {
  favs: Favourites;
  defaults: Favourites;
  models: Model[];
  sections: Access[];
  rows: (section: Access, lab: string) => Model[];
  renderModels: (label: string, list: Model[]) => React.ReactNode;
  onChange: (next: Favourites, message: string) => void;
  onViewLab: (lab: string) => void;
}

type Ask = { title: string; description: string; confirmLabel: string; run: () => void };

function FavouritesView({ favs, defaults, models, sections, rows, renderModels, onChange, onViewLab }: FavouritesViewProps) {
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [ask, setAsk] = useState<Ask | null>(null);
  const key = (s: Access, lab: string) => `${s}:${lab}`;
  const shownKeys = sections.flatMap((s) => favs[s].map((lab) => key(s, lab)));
  const total = countFavourites(favs);
  const toggle = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const stopEditing = () => { setEditing(false); setPicked([]); };
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const btn = "rounded-full border border-glass-card-border px-3 py-1.5 text-xs font-semibold text-sun-dark hover:bg-sun-dark/5 disabled:opacity-40 disabled:hover:bg-transparent";

  return (
    <section aria-label="Favourite labs" className="space-y-8">
      {/* Manage bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-glass-card-border bg-sun-surface px-4 py-3">
        <Star className="h-4 w-4 fill-current text-sun-orange" />
        {editing ? (
          <>
            <span className="text-sm font-semibold text-sun-dark">{picked.length} selected</span>
            <button className={btn} onClick={() => setPicked(picked.length === shownKeys.length ? [] : shownKeys)} disabled={shownKeys.length === 0}>
              {picked.length === shownKeys.length && shownKeys.length > 0 ? "Select none" : "Select all"}
            </button>
            <div className="flex-1" />
            <button
              className="rounded-full bg-sun-dark px-3.5 py-1.5 text-xs font-semibold text-sun-bg hover:opacity-85 disabled:opacity-40"
              disabled={picked.length === 0}
              onClick={() => setAsk({
                title: `Remove ${plural(picked.length, "favourite")}?`,
                description: "They leave your favourites. You can add them back any time with the star, or undo straight after.",
                confirmLabel: "Remove",
                run: () => { onChange(removeLabs(favs, picked), `Removed ${plural(picked.length, "favourite")}`); stopEditing(); },
              })}
            >
              Remove selected
            </button>
            <button className={btn} onClick={stopEditing}>Done</button>
          </>
        ) : (
          <>
            <span className="text-sm font-semibold text-sun-dark">{plural(total, "favourite lab")}</span>
            <span className="hidden sm:inline text-xs text-sun-muted">· star any lab to add it</span>
            <div className="flex-1" />
            <button className={btn} onClick={() => setEditing(true)} disabled={total === 0}>Select to remove</button>
            <button
              className={btn}
              onClick={() => setAsk({
                title: "Reset to the top 5 labs?",
                description: "Your favourites are replaced by the top 5 labs in each section (most models first). You can undo straight after.",
                confirmLabel: "Reset",
                run: () => onChange(defaults, "Favourites reset to the top 5 labs"),
              })}
            >
              Reset to top 5
            </button>
            <button
              className={btn}
              disabled={total === 0}
              onClick={() => setAsk({
                title: "Clear all favourites?",
                description: `All ${plural(total, "favourite lab")} are removed from every section. You can undo straight after, or reset to the top 5.`,
                confirmLabel: "Clear all",
                run: () => onChange(emptyFavourites(), "Cleared all favourites"),
              })}
            >
              Clear all
            </button>
          </>
        )}
      </div>

      {sections.map((s) => {
        const list = favs[s];
        const candidates = rankLabs(models, s).filter((l) => !list.includes(l));
        return (
          <div key={s} className="space-y-5">
            <div className="flex flex-wrap items-center gap-3 border-b border-glass-card-border pb-2">
              <AccessBadge access={s} />
              <h2 className="font-display text-lg font-semibold text-sun-dark">{ACCESS_LABEL[s]}</h2>
              <span className="text-xs text-sun-muted">{plural(list.length, "lab")}</span>
              <div className="flex-1" />
              {candidates.length > 0 && (
                <select
                  value=""
                  onChange={(e) => e.target.value && onChange(addLab(favs, e.target.value, [s]), `Added ${providerName(e.target.value)} to ${ACCESS_LABEL[s]}`)}
                  aria-label={`Add a lab to ${ACCESS_LABEL[s]} favourites`}
                  className={cn(field, "rounded-full")}
                >
                  <option value="">+ Add a lab</option>
                  {candidates.map((l) => <option key={l} value={l}>{providerName(l)}</option>)}
                </select>
              )}
              {list.length > 0 && !editing && (
                <button
                  className="text-xs font-semibold text-sun-muted hover:text-sun-dark"
                  onClick={() => setAsk({
                    title: `Clear ${ACCESS_LABEL[s]} favourites?`,
                    description: `${plural(list.length, "lab")} leave this section. Other sections are not touched. You can undo straight after.`,
                    confirmLabel: "Clear section",
                    run: () => onChange({ ...favs, [s]: [] }, `Cleared ${ACCESS_LABEL[s]} favourites`),
                  })}
                >
                  Clear section
                </button>
              )}
            </div>

            {list.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-glass-card-border p-6 text-center text-sm text-sun-muted">
                No {ACCESS_LABEL[s].toLowerCase()} favourites yet. Star a lab, pick one from <b>+ Add a lab</b>, or{" "}
                <button
                  className="font-semibold text-sun-dark underline underline-offset-2 hover:text-sun-amber"
                  onClick={() => onChange({ ...favs, [s]: defaults[s] }, `Added the top ${defaults[s].length} ${ACCESS_LABEL[s]} labs`)}
                >
                  add the top {defaults[s].length}
                </button>.
              </div>
            ) : (
              list.map((lab) => {
                const k = key(s, lab);
                const ms = rows(s, lab);
                return (
                  <div key={k} className={cn("rounded-2xl transition-colors", editing && "p-3 ring-1 ring-glass-card-border", editing && picked.includes(k) && "bg-sun-yellow-dim ring-sun-orange")}>
                    <div className="flex items-center gap-3 mb-3">
                      {editing && (
                        <input
                          type="checkbox"
                          checked={picked.includes(k)}
                          onChange={() => toggle(k)}
                          aria-label={`Select ${providerName(lab)} (${ACCESS_LABEL[s]})`}
                          className="h-4 w-4 accent-[var(--sun-orange)]"
                        />
                      )}
                      <Monogram lab={lab} />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-sun-dark leading-tight">{providerName(lab)}</h3>
                        <div className="text-[11px] text-sun-muted">{plural(ms.length, `${ACCESS_LABEL[s].toLowerCase()} model`)}</div>
                      </div>
                      <div className="ml-auto flex items-center gap-1">
                        {!editing && (
                          <StarButton on name={providerName(lab)} onClick={() => onChange(removeLabs(favs, [k]), `Removed ${providerName(lab)} from ${ACCESS_LABEL[s]}`)} />
                        )}
                        <button onClick={() => onViewLab(lab)} className="text-xs font-semibold text-sun-dark hover:text-sun-amber whitespace-nowrap">View all →</button>
                      </div>
                    </div>
                    {ms.length ? renderModels(providerName(lab), ms) : (
                      <p className="rounded-xl border border-dashed border-glass-card-border px-4 py-3 text-xs text-sun-muted">No models from this lab match the current filters.</p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        );
      })}

      <ConfirmDialog
        open={!!ask}
        title={ask?.title ?? ""}
        description={ask?.description ?? ""}
        confirmLabel={ask?.confirmLabel ?? ""}
        onConfirm={() => { ask?.run(); setAsk(null); }}
        onCancel={() => setAsk(null)}
      />
    </section>
  );
}

// ---------- detail panel ----------
function ModelDetail({
  m, isNew, more, comparing, compareFull, onCompare, onOpen,
}: {
  m: Model;
  isNew: boolean;
  more: Model[];
  comparing: boolean;
  compareFull: boolean;
  onCompare: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  const stats: [string, string][] = [
    ["Context window", fmtTokens(m.context)],
    ["Max output", fmtTokens(m.maxOutput)],
    ["Input $ / 1M", fmtPrice(m.priceIn)],
    ["Output $ / 1M", fmtPrice(m.priceOut)],
    ["Parameters", fmtParams(m.params)],
    ["Active params", m.activeParams ? fmtParams(m.activeParams) : "-"],
  ];
  const facts: [string, React.ReactNode][] = [
    ["Lab", providerName(m.provider)],
    ["Released", fmtDate(m.created)],
    ["Access", <AccessBadge key="a" access={m.access} />],
    ["License", m.license ?? (m.hf ? "See model card" : "Proprietary")],
    ["Tier", TIER_LABEL[m.tier]],
    ["Knowledge cutoff", m.cutoff ?? "Not published"],
    ...(m.hf
      ? ([
          ["Downloads (30 days)", m.downloads != null ? fmtCount(m.downloads) : "-"],
          ["Hugging Face likes", m.likes != null ? fmtCount(m.likes) : "-"],
        ] as [string, React.ReactNode][])
      : []),
    ["Input", m.input.join(", ")],
    ["Output", m.output.join(", ")],
    ["Model id", <code key="id" className="text-[11px] break-all">{m.id}</code>],
  ];
  return (
    <div className="space-y-6">
      <div className={cn("h-1.5 -mx-6 -mt-6", ACCESS_STYLE[m.access].stripe)} />
      <div className="flex flex-wrap items-center justify-end gap-1.5 pr-8 !mt-1">
        <SourceLinks m={m} />
        <button
          onClick={() => onCompare(m.id)}
          disabled={compareFull && !comparing}
          className={cn(pill(comparing), "h-7 py-0 disabled:opacity-40")}
        >
          {comparing ? "✓ In compare" : "+ Add to compare"}
        </button>
      </div>
      <header className="flex items-start gap-3 !mt-3">
        <Monogram lab={m.provider} size="lg" />
        <div className="min-w-0">
          <div className="text-xs text-sun-muted">{providerName(m.provider)} · {fmtDate(m.created)}</div>
          <SheetTitle className="text-xl font-bold text-sun-dark leading-tight">{shortName(m)}</SheetTitle>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {isNew && <span className="rounded-full bg-sun-coral text-white px-2 py-0.5 text-[10px] font-bold">NEW</span>}
            <AccessBadge access={m.access} />
            <span className="rounded-full border border-glass-card-border px-2 py-0.5 text-[10px] font-semibold text-sun-dark">{TIER_LABEL[m.tier]}</span>
          </div>
        </div>
      </header>

      <SheetDescription className="text-sm leading-relaxed text-sun-dark">
        {m.description || "No description published yet."}
      </SheetDescription>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-glass-card-border bg-sun-surface p-3">
            <div className="text-[9px] uppercase tracking-wider font-semibold text-sun-muted">{k}</div>
            <div className="text-lg font-bold text-sun-dark">{v}</div>
          </div>
        ))}
      </div>

      <section>
        <h4 className="text-[10px] font-bold uppercase tracking-[0.16em] text-sun-amber mb-2">Capabilities</h4>
        <Capabilities m={m} labels />
      </section>

      <section>
        <h4 className="text-[10px] font-bold uppercase tracking-[0.16em] text-sun-amber mb-2">Benchmarks</h4>
        {m.bench ? (
          <div className="space-y-2.5">
            {BENCHMARKS.map((b) => {
              const v = m.bench?.[b.key];
              return (
                <div key={b.key} className="text-xs">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-sun-dark">
                      {b.label} <span className="font-normal text-sun-muted">{b.bench}</span>
                    </span>
                    <span className={cn("font-bold", v == null ? "text-sun-muted" : "text-sun-dark")}>{v == null ? "not run" : `${v}%`}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-sun-yellow-dim overflow-hidden">
                    <div className="h-full rounded-full bg-sun-yellow" style={{ width: `${v ?? 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-sun-muted">Not yet scored by Epoch AI - check the leaderboards linked below.</p>
        )}
        <p className="mt-2 text-[10px] text-sun-muted">
          Independent runs by <a className="underline" href="https://epoch.ai/benchmarks" target="_blank" rel="noopener noreferrer">Epoch AI</a> (CC BY 4.0),
          best score across effort settings, as of {fmtDate(Date.parse(seed.generatedAt) / 1000)}.
        </p>
      </section>

      <section>
        <h4 className="text-[10px] font-bold uppercase tracking-[0.16em] text-sun-amber mb-2">Details</h4>
        <dl className="divide-y divide-glass-card-border rounded-xl border border-glass-card-border">
          {facts.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4 px-3 py-2 text-xs">
              <dt className="text-sun-muted whitespace-nowrap">{k}</dt>
              <dd className="text-sun-dark text-right">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {more.length > 0 && (
        <section>
          <h4 className="text-[10px] font-bold uppercase tracking-[0.16em] text-sun-amber mb-2">More from {providerName(m.provider)}</h4>
          <ul className="space-y-1">
            {more.map((o) => (
              <li key={o.id}>
                <button onClick={() => onOpen(o.id)} className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-xs text-left hover:bg-sun-yellow-dim">
                  <span className="font-semibold text-sun-dark truncate">{shortName(o)}</span>
                  <span className="text-sun-muted whitespace-nowrap">{fmtDate(o.created)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-[11px] text-sun-muted">
        Benchmarks: compare this model on{" "}
        <a className="underline" href="https://lmarena.ai/leaderboard" target="_blank" rel="noopener noreferrer">LMArena</a>,{" "}
        <a className="underline" href="https://artificialanalysis.ai/leaderboards/models" target="_blank" rel="noopener noreferrer">Artificial Analysis</a> and{" "}
        <a className="underline" href="https://epoch.ai/benchmarks" target="_blank" rel="noopener noreferrer">Epoch AI</a>.
      </p>
    </div>
  );
}

function CompareTable({ models }: { models: Model[] }) {
  const rows: { label: string; value: (m: Model) => React.ReactNode; num?: (m: Model) => number | null; best?: "max" | "min" }[] = [
    { label: "Lab", value: (m) => providerName(m.provider) },
    { label: "Released", value: (m) => fmtDate(m.created), num: (m) => m.created, best: "max" },
    { label: "Access", value: (m) => <AccessBadge access={m.access} /> },
    { label: "License", value: (m) => m.license ?? (m.hf ? "See model card" : "Proprietary") },
    { label: "Tier", value: (m) => TIER_LABEL[m.tier] },
    { label: "Parameters", value: (m) => fmtParams(m.params) + (m.activeParams ? ` (${fmtParams(m.activeParams)} active)` : "") },
    { label: "Context window", value: (m) => fmtTokens(m.context), num: (m) => m.context, best: "max" },
    { label: "Max output", value: (m) => fmtTokens(m.maxOutput), num: (m) => m.maxOutput, best: "max" },
    { label: "Input $/1M tokens", value: (m) => fmtPrice(m.priceIn), num: (m) => m.priceIn, best: "min" },
    { label: "Output $/1M tokens", value: (m) => fmtPrice(m.priceOut), num: (m) => m.priceOut, best: "min" },
    ...BENCHMARKS.map((b) => ({
      label: `${b.label} (${b.bench})`,
      value: (m: Model) => (m.bench?.[b.key] != null ? `${m.bench[b.key]}%` : "-"),
      num: (m: Model) => m.bench?.[b.key] ?? null,
      best: "max" as const,
    })),
    { label: "Downloads / month", value: (m) => (m.downloads ? fmtCount(m.downloads) : "-"), num: (m) => m.downloads ?? null, best: "max" },
    { label: "Capabilities", value: (m) => <Capabilities m={m} labels /> },
    { label: "Input", value: (m) => m.input.join(", ") },
    { label: "Output", value: (m) => m.output.join(", ") },
    { label: "Knowledge cutoff", value: (m) => m.cutoff ?? "-" },
  ];
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr>
            <th className="px-3 py-2 text-left" />
            {models.map((m) => (
              <th key={m.id} className="px-3 py-2 text-left min-w-[170px]">
                <div className="flex items-center gap-2">
                  <Monogram lab={m.provider} size="sm" />
                  <span className="font-bold text-sun-dark">{shortName(m)}</span>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const vals = r.num ? models.map(r.num).filter((v): v is number => v !== null) : [];
            const target = r.best && new Set(vals).size > 1 ? (r.best === "max" ? Math.max(...vals) : Math.min(...vals)) : null;
            return (
              <tr key={r.label} className="border-t border-glass-card-border">
                <th className="px-3 py-2 text-left font-semibold text-sun-muted whitespace-nowrap">{r.label}</th>
                {models.map((m) => (
                  <td key={m.id} className={cn("px-3 py-2 text-sun-dark", target !== null && r.num?.(m) === target && "bg-sun-yellow-dim font-semibold")}>
                    {r.value(m)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------- spotlight: the open model centred, its neighbours fanned out either side ----------
const SPOT_W = 672; // centre panel width (px); side cards sit just past its edges
function Spotlight({
  list, index, onIndex, onClose, center, side,
}: {
  list: Model[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  center: React.ReactNode;
  side: (m: Model) => React.ReactNode;
}) {
  const go = (d: number) => onIndex(Math.min(list.length - 1, Math.max(0, index + d)));
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === "ArrowRight") go(1);
      }}
    >
      {list.map((m, i) => {
        const k = i - index;
        if (Math.abs(k) > 2) return null;
        const x = k === 0 ? 0 : Math.sign(k) * (SPOT_W / 2 + 100 + (Math.abs(k) - 1) * 190);
        return (
          <div
            key={m.id}
            className={cn("absolute left-1/2 top-1/2 transition-[transform,opacity] duration-300 ease-out", k !== 0 && "hidden lg:block w-[288px] rounded-2xl shadow-glass-lg")}
            style={{
              transform: `translate(-50%, -50%) translateX(${x}px) scale(${1 - 0.1 * Math.abs(k)})`,
              zIndex: 10 - Math.abs(k),
            }}
          >
            {k === 0 ? (
              <div className="relative rounded-2xl border border-glass-modal-border bg-sun-bg shadow-glass-lg overflow-hidden" style={{ width: `min(${SPOT_W}px, calc(100vw - 2rem))` }}>
                <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 rounded-full p-1.5 text-sun-muted hover:text-sun-dark hover:bg-sun-yellow-dim">
                  <X className="h-4 w-4" />
                </button>
                <div className="max-h-[80vh] overflow-y-auto p-6">{center}</div>
              </div>
            ) : (
              side(m)
            )}
          </div>
        );
      })}
      {list.length > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-full border border-glass-modal-border bg-glass-modal-bg shadow-glass-md px-2 py-1 text-xs font-semibold text-sun-dark">
          <button onClick={() => go(-1)} disabled={index === 0} aria-label="Previous model" className="rounded-full p-1.5 hover:bg-sun-yellow-dim disabled:opacity-30">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="tabular-nums">{index + 1} / {list.length}</span>
          <button onClick={() => go(1)} disabled={index === list.length - 1} aria-label="Next model" className="rounded-full p-1.5 hover:bg-sun-yellow-dim disabled:opacity-30">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- dashboard tiles: what the latest pull says, every row opens something ----------
interface Row { id: string; label: string; sub: string; value: string; onClick: () => void }
function Tile({ title, note, rows }: { title: string; note: string; rows: Row[] }) {
  return (
    <section className="rounded-2xl border border-glass-card-border bg-sun-surface p-3">
      <div className="flex items-baseline justify-between gap-2 px-1.5 mb-1">
        <h2 className="text-xs font-bold text-sun-dark">{title}</h2>
        <span className="text-[10px] text-sun-muted">{note}</span>
      </div>
      <ul>
        {rows.map((r) => (
          <li key={r.id}>
            <button onClick={r.onClick} className="w-full flex items-center gap-2 rounded-lg px-1.5 py-1 text-left text-xs hover:bg-sun-yellow-dim">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-sun-dark">{r.label}</span>
                <span className="block truncate text-[10px] text-sun-muted">{r.sub}</span>
              </span>
              <span className="whitespace-nowrap font-bold text-sun-dark">{r.value}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Dashboard({
  models, labs, now, onModel, onLab,
}: {
  models: Model[];
  labs: LabStat[];
  now: number;
  onModel: (id: string, list: Model[]) => void;
  onLab: (key: string) => void;
}) {
  const newest = [...models].sort((a, b) => b.created - a.created).slice(0, 5);
  const leaders = BENCHMARKS.flatMap((b) => {
    const ranked = models.filter((m) => m.bench?.[b.key] != null).sort((x, y) => y.bench![b.key]! - x.bench![b.key]!);
    return ranked.length ? [{ b, m: ranked[0], ranked: ranked.slice(0, 10) }] : [];
  });
  const top = (value: (m: Model) => number | null | undefined, dir: 1 | -1 = 1) =>
    models.filter((m) => value(m) != null).sort((a, b) => dir * (value(b)! - value(a)!)).slice(0, 10);
  const records: [string, Model[], (m: Model) => string][] = [
    ["Longest context", top((m) => m.context), (m) => fmtTokens(m.context)],
    ["Biggest model", top((m) => m.params), (m) => fmtParams(m.params)],
    ["Cheapest paid input / 1M", top((m) => (m.priceIn ? m.priceIn : null), -1), (m) => fmtPrice(m.priceIn)],
    ["Most downloaded", top((m) => m.downloads), (m) => fmtCount(m.downloads!)],
    ["Most liked", top((m) => m.likes), (m) => fmtCount(m.likes!)],
  ];
  const recent = (days: number) => models.filter((m) => now - m.created <= days * 86400).length;
  const busiest = [...labs].sort((a, b) => b.recent - a.recent).slice(0, 5);
  const sub = (m: Model) => `${providerName(m.provider)} · ${ACCESS_LABEL[m.access]}`;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Tile
        title="Just released"
        note={`${recent(7)} this week · ${recent(30)} in 30 days`}
        rows={newest.map((m) => ({ id: m.id, label: shortName(m), sub: sub(m), value: fmtDate(m.created).replace(/ \d{4}$/, ""), onClick: () => onModel(m.id, newest) }))}
      />
      <Tile
        title="Benchmark leaders"
        note="Epoch AI"
        rows={leaders.map(({ b, m, ranked }) => ({ id: b.key, label: shortName(m), sub: b.label, value: `${m.bench![b.key]}%`, onClick: () => onModel(m.id, ranked) }))}
      />
      <Tile
        title="Record holders"
        note="all models"
        rows={records.filter(([, l]) => l.length).map(([k, l, fmt]) => ({ id: k, label: shortName(l[0]), sub: k, value: fmt(l[0]), onClick: () => onModel(l[0].id, l) }))}
      />
      <Tile
        title="Busiest labs"
        note="releases, 90 days"
        rows={busiest.map((l) => ({ id: l.key, label: providerName(l.key), sub: `latest ${fmtDate(l.newest)}`, value: String(l.recent), onClick: () => onLab(l.key) }))}
      />
    </div>
  );
}

// ---------- page ----------
export function ModelTracker() {
  const [models, setModels] = useState<Model[]>(seed.models);
  const [status, setStatus] = useState<Status>({ state: "checking" });
  const [now, setNow] = useState(() => Date.parse(seed.generatedAt) / 1000);
  const [lastSeen, setLastSeen] = useState<number | null>(null);

  const [lab, setLab] = useState("all");
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState("size"); // biggest models first by default
  const [labSort, setLabSort] = useState<LabSort>("latest");
  const [labQuery, setLabQuery] = useState("");
  const [access, setAccess] = useState<Access | "all">("all");
  const [tier, setTier] = useState<Tier | "all">("all");
  const [modality, setModality] = useState("any");
  const [within, setWithin] = useState(0); // days, 0 = any time
  const [reasoningOnly, setReasoningOnly] = useState(false);
  const [freeOnly, setFreeOnly] = useState(false);
  const [view, setView] = useState<"carousel" | "grid">("carousel");
  const [showFilters, setShowFilters] = useState(false);
  const [tab, setTab] = useState<TabKey>("models");
  const [pulls, setPulls] = useState(0); // bumped by "Check latest" so the news feeds pull again too
  const feeds = useNewsFeeds(pulls); // pulled as the page opens, not on first click of the tab
  // Section menus (left column): task types, benchmark skill, news sources and topic
  const [findAsk, setFindAsk] = useState<FindAsk>(null);
  const [findFilters, setFindFilters] = useState<FindFilters>(NO_FILTERS);
  const [benchCat, setBenchCat] = useState(BENCH_CATEGORIES[0]);
  const [newsSources, setNewsSourcesState] = useState<SourceKey[]>(SOURCE_KEYS);
  const [newsTopic, setNewsTopic] = useState("all");
  const toggleNeed = (k: NeedKey) =>
    setFindAsk((a) => {
      const needs = a?.needs.includes(k) ? a.needs.filter((n) => n !== k) : [...(a?.needs ?? []), k];
      return needs.length || a?.query ? { query: a?.query ?? "", needs } : null;
    });
  const toggleSource = (k: SourceKey) => {
    const next = SOURCE_KEYS.filter((x) => (x === k ? !newsSources.includes(k) : newsSources.includes(x)));
    setNewsSourcesState(next);
    writeJson(NEWS_KEY, next);
  };
  // Favourite labs (null until read from storage) and which lab view is showing
  const [favs, setFavsState] = useState<Favourites | null>(null);
  const [labView, setLabViewState] = useState<"all" | "favourites">("all");
  const [undo, setUndo] = useState<{ prev: Favourites; message: string } | null>(null);
  const pickTab = (t: TabKey) => {
    setTab(t);
    window.history.replaceState(null, "", t === "models" ? window.location.pathname : `#${t}`);
  };
  const [dashOpen, setDashOpen] = useState(false); // opened from the toolbar icon; the models come first
  const dashRef = useRef<HTMLDivElement>(null);
  const belowRef = useRef<HTMLDivElement>(null);
  // Auto-collapse once the tiles are scrolled out of view, holding the content below where it is
  useEffect(() => {
    if (!dashOpen) return;
    const onScroll = () => {
      const dash = dashRef.current, below = belowRef.current;
      if (!dash || !below || dash.getBoundingClientRect().bottom > 56) return;
      const before = below.getBoundingClientRect().top;
      flushSync(() => setDashOpen(false));
      window.scrollBy({ top: below.getBoundingClientRect().top - before, behavior: "instant" });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [dashOpen, lab, tab]);
  const toggleDash = () => {
    writeJson(DASH_KEY, !dashOpen);
    setDashOpen(!dashOpen);
  };

  // open spotlight: the model in the centre and the list it was opened from
  const [spot, setSpot] = useState<{ id: string; ids: string[] } | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // The live check: OpenRouter's catalog (one call covers every lab it serves), then Hugging Face
  // for any open model the snapshot doesn't know the license of yet.
  const check = useCallback(async () => {
    setStatus({ state: "checking" });
    setNow(Date.now() / 1000);
    try {
      const res = await fetch(OPENROUTER_URL, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const hfCache = readJson<Record<string, HfInfo>>(HF_KEY) ?? {};
      const withCached = (list: Model[]) => list.map((m) => (hfCache[m.id] ? withHf(m, hfCache[m.id]) : m));
      let list = withCached(mergeModels(seed.models, normalizeOpenRouter((await res.json()).data ?? [])));
      setModels(list);
      setStatus({ state: "ok", at: Date.now() });
      writeJson(CACHE_KEY, { checkedAt: Date.now(), models: list });
      writeJson(SEEN_KEY, Math.max(...list.map((m) => m.created)));

      const missing = list.filter((m) => m.hf && !m.license && !hfCache[m.id]).slice(0, 24);
      for (let i = 0; i < missing.length; i += 6) {
        await Promise.all(missing.slice(i, i + 6).map(async (m) => {
          try {
            const r = await fetch(hfUrl(m.hf!));
            hfCache[m.id] = r.ok ? parseHf(await r.json()) : { license: null, params: null, downloads: null, likes: null };
          } catch { /* try again next visit */ }
        }));
      }
      if (missing.length) {
        writeJson(HF_KEY, hfCache);
        list = withCached(list);
        setModels(list);
        writeJson(CACHE_KEY, { checkedAt: Date.now(), models: list });
      }
    } catch {
      setStatus({ state: "failed", at: Date.parse(seed.generatedAt) });
    }
  }, []);

  useEffect(() => {
    // Show the last result straight away, then check for anything newer. localStorage only exists
    // after hydration, so these one-off reads have to happen here.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (readJson(DASH_KEY) === true) setDashOpen(true);
    setFavsState(parseFavourites(readJson(FAV_KEY)) ?? defaultFavourites(seed.models));
    if (readJson(LAB_VIEW_KEY) === "favourites") setLabViewState("favourites");
    const savedSources = readJson<unknown>(NEWS_KEY);
    if (Array.isArray(savedSources)) setNewsSourcesState(SOURCE_KEYS.filter((k) => savedSources.includes(k)));
    const hash = TABS.find(([k]) => `#${k}` === window.location.hash);
    if (hash) setTab(hash[0]);
    const cache = readJson<{ checkedAt: number; models: Model[] }>(CACHE_KEY);
    if (cache?.models?.length && cache.checkedAt > Date.parse(seed.generatedAt)) setModels(cache.models);
    const seen = readJson<number>(SEEN_KEY);
    // First visit: everything from the last 7 days counts as new
    setLastSeen(seen ?? Date.now() / 1000 - 7 * DAY);
    /* eslint-enable react-hooks/set-state-in-effect */
    void check();
  }, [check]);

  const isNew = useCallback((m: Model) => lastSeen !== null && m.created > lastSeen, [lastSeen]);

  // Favourites: every change is saved and can be undone from the toast
  const defaults = useMemo(() => defaultFavourites(models), [models]);
  const currentFavs = favs ?? defaults;
  const changeFavs = (next: Favourites, message: string) => {
    setUndo({ prev: currentFavs, message });
    setFavsState(next);
    writeJson(FAV_KEY, next);
  };
  const undoFavs = () => {
    if (!undo) return;
    setFavsState(undo.prev);
    writeJson(FAV_KEY, undo.prev);
    setUndo(null);
  };
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(t);
  }, [undo]);
  const toggleStar = (labKey: string) =>
    isFavourite(currentFavs, labKey)
      ? changeFavs(removeLabs(currentFavs, [labKey]), `Removed ${providerName(labKey)} from favourites`)
      : changeFavs(addLab(currentFavs, labKey, labSections(models, labKey)), `Added ${providerName(labKey)} to favourites`);
  const setLabView = (v: "all" | "favourites") => {
    setLabViewState(v);
    writeJson(LAB_VIEW_KEY, v);
  };
  const showLabView = (v: "all" | "favourites") => {
    setLab("all");
    setLabView(v);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const statusText =
    status.state === "checking" ? "Checking the labs..." : status.state === "ok" ? `Checked ${ago(status.at)}` : `Live check failed - snapshot from ${fmtDate(status.at / 1000)}`;
  const iconBtn = "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-glass-card-border bg-sun-surface text-sun-dark hover:bg-sun-dark/5 disabled:opacity-60 transition-colors";
  const maxContext = useMemo(() => Math.max(4097, ...models.map((m) => m.context ?? 0)), [models]);

  const sortDef = SORTS.find((s) => s.key === sortKey)!;
  // Labs ranked by benchmark use the benchmark the models are sorted by, else GPQA Diamond (widest coverage)
  const labBench = BENCHMARKS.find((b) => `bench-${b.key}` === sortKey) ?? BENCHMARKS.find((b) => b.key === "reasoning")!;

  // Everything except the lab filter - the sidebar counts show where matches are
  const matching = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cmp = sortDef.cmp;
    return models
      .filter((m) =>
        (access === "all" || m.access === access) &&
        (tier === "all" || m.tier === tier) &&
        (!reasoningOnly || m.reasoning) &&
        (!freeOnly || m.free) &&
        (!within || m.created > now - within * DAY) &&
        (modality === "any" ||
          (modality === "vision" && m.input.includes("image")) ||
          (modality === "audio" && (m.input.includes("audio") || m.output.includes("audio"))) ||
          (modality === "image-out" && m.output.includes("image")) ||
          (modality === "video" && m.input.includes("video"))) &&
        (!q || m.name.toLowerCase().includes(q) || m.id.includes(q) || providerName(m.provider).toLowerCase().includes(q) || (m.license ?? "").includes(q)),
      )
      .sort(cmp);
  }, [models, query, sortDef, access, tier, reasoningOnly, freeOnly, within, modality, now]);

  const allLabs = useMemo(() => {
    const stats = new Map<string, LabStat>();
    for (const m of models) {
      const s = stats.get(m.provider) ?? { key: m.provider, total: 0, matches: 0, newest: 0, recent: 0, fresh: 0, downloads: 0, topBench: null };
      s.total++;
      s.newest = Math.max(s.newest, m.created);
      if (m.created > now - 90 * DAY) s.recent++;
      if (isNew(m)) s.fresh++;
      s.downloads += m.downloads ?? 0;
      const score = m.bench?.[labBench.key];
      if (score != null) s.topBench = Math.max(s.topBench ?? 0, score);
      stats.set(m.provider, s);
    }
    for (const m of matching) stats.get(m.provider)!.matches++;
    const by = (f: (l: LabStat) => number) => (a: LabStat, b: LabStat) => f(b) - f(a) || b.newest - a.newest;
    const cmp = {
      latest: by((l) => l.newest),
      name: (a: LabStat, b: LabStat) => providerName(a.key).localeCompare(providerName(b.key)),
      models: by((l) => l.total),
      active: by((l) => l.recent),
      bench: by((l) => l.topBench ?? -1),
      downloads: by((l) => l.downloads),
    }[labSort];
    return [...stats.values()].sort(cmp);
  }, [models, matching, isNew, now, labSort, labBench]);

  const labs = useMemo(() => {
    const q = labQuery.trim().toLowerCase();
    return q ? allLabs.filter((l) => providerName(l.key).toLowerCase().includes(q) || l.key.includes(q)) : allLabs;
  }, [allLabs, labQuery]);

  const byLab = useMemo(() => {
    const groups = new Map<string, Model[]>();
    for (const m of matching) groups.set(m.provider, [...(groups.get(m.provider) ?? []), m]);
    return groups;
  }, [matching]);

  const counts = useMemo(() => {
    const c: Record<Access | "all", number> = { all: models.length, paid: 0, "open-weight": 0, "open-source": 0 };
    for (const m of models) c[m.access]++;
    return c;
  }, [models]);

  const latest = useMemo(() => [...matching].sort((a, b) => b.created - a.created).slice(0, 16), [matching]);
  const newCount = lastSeen === null ? 0 : models.filter(isNew).length;
  const compared = compare.map((id) => models.find((m) => m.id === id)).filter((m): m is Model => !!m);
  const spotList = spot ? spot.ids.map((id) => models.find((m) => m.id === id)).filter((m): m is Model => !!m) : [];
  const spotIndex = spot ? spotList.findIndex((m) => m.id === spot.id) : -1;
  const detail = spotIndex >= 0 ? spotList[spotIndex] : undefined;
  // Ticked card opened with other ticks: fan out the picks; otherwise the row it came from
  const openDetail = (id: string, list: Model[]) => {
    const ids = compare.includes(id) && compare.length > 1 ? compare : list.map((m) => m.id);
    setSpot({ id, ids: ids.includes(id) ? ids : [id] });
  };
  const activeFilters = [access !== "all", tier !== "all", modality !== "any", within > 0, reasoningOnly, freeOnly, !!query].filter(Boolean).length;

  const toggleCompare = (id: string) =>
    setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < MAX_COMPARE ? [...c, id] : c));
  const resetFilters = () => {
    setQuery(""); setAccess("all"); setTier("all"); setModality("any"); setWithin(0); setReasoningOnly(false); setFreeOnly(false);
  };
  const pickLab = (k: string) => {
    if (k === "all") setLabView("all");
    setLab(k);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const card = (m: Model, list: Model[], extra: Partial<CardProps> = {}) => (
    <ModelCard
      key={m.id}
      m={m}
      isNew={isNew(m)}
      maxContext={maxContext}
      comparing={compare.includes(m.id)}
      compareFull={compare.length >= MAX_COMPARE}
      onOpen={(id) => openDetail(id, list)}
      onCompare={toggleCompare}
      metric={sortDef.metric?.(m)}
      {...extra}
    />
  );

  const findMenu = (
    <FinderMenu models={models} asked={findAsk} onToggle={toggleNeed} onClear={() => setFindAsk(null)} />
  );
  const newsMenu = (
    <NewsMenu feeds={feeds} models={models} sources={newsSources} onToggleSource={toggleSource} topic={newsTopic} setTopic={setNewsTopic} />
  );

  const selectedLab = allLabs.find((l) => l.key === lab);
  const labModels = lab === "all" ? [] : (byLab.get(lab) ?? []);
  const emptyState = (
    <div className="rounded-2xl border border-dashed border-glass-card-border p-10 text-center">
      <p className="text-sm text-sun-dark font-semibold">No models match these filters.</p>
      <button onClick={resetFilters} className={cn(pill(false), "mt-3")}>Reset filters</button>
    </div>
  );

  return (
    <div className="pb-24 lg:grid lg:grid-cols-[272px_minmax(0,1fr)] lg:gap-8">
      {/* Left menu: title, sections, access and labs */}
      <aside className="hidden lg:block">
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-1 pb-6 [scrollbar-width:thin] space-y-4">
          <div>
            <h1 className="font-display text-xl font-semibold tracking-[-0.02em] text-sun-dark">AI Model Hub</h1>
            <p className="mt-0.5 text-xs text-sun-muted">
              {counts.all} models · {allLabs.length} labs
              {newCount > 0 && <span className="font-semibold text-sun-coral-text"> · {newCount} new</span>}
            </p>
          </div>
          <Segmented
            label="Sections"
            value={tab}
            onChange={pickTab}
            cols={2}
            options={TABS.map(([k, label]) => ({ value: k, label }))}
          />
          {tab === "models" && (
            <>
              <div>
                <p className="px-1 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-sun-subtle">Access</p>
                <Segmented
                  label="Access"
                  value={access}
                  onChange={setAccess}
                  cols={2}
                  options={(["all", "paid", "open-weight", "open-source"] as const).map((a) => ({
                    value: a,
                    title: `${counts[a]} models`,
                    label: (
                      <>
                        {a !== "all" && <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", ACCESS_STYLE[a].stripe)} />}
                        {a === "all" ? "All access" : ACCESS_LABEL[a]}
                        <span className="opacity-60">{counts[a]}</span>
                      </>
                    ),
                  }))}
                />
              </div>
              <LabNav
                labs={labs}
                lab={lab}
                setLab={pickLab}
                totalMatches={matching.length}
                labSort={labSort}
                setLabSort={setLabSort}
                labQuery={labQuery}
                setLabQuery={setLabQuery}
                benchLabel={labBench.bench}
                favs={currentFavs}
                labView={labView}
                onLabView={showLabView}
                onStar={toggleStar}
              />
            </>
          )}
          {tab === "find" && findMenu}
          {tab === "benchmarks" && <BenchmarksMenu category={benchCat} setCategory={setBenchCat} />}
          {tab === "news" && newsMenu}
        </div>
      </aside>

      <div className="min-w-0">
        {/* Phones and tablets: title and sections up top, the sidebar is hidden */}
        <div className="lg:hidden mb-3 space-y-3">
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-sun-dark">AI Model Hub</h1>
          <div role="tablist" aria-label="Sections" className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
            {TABS.map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => pickTab(k)} className={pill(tab === k)}>{label}</button>
            ))}
          </div>
        </div>

        {tab === "models" && (
          <div className="sticky top-14 z-20 -mx-1 px-1 py-2.5 bg-sun-bg border-b border-glass-card-border space-y-2.5">
            {/* Tools: search, then icons */}
            <div className="flex items-center gap-1.5">
              <label className="relative flex-1 min-w-0">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-sun-muted" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search models, labs or licenses..."
                  aria-label="Search models"
                  className={cn(field, "w-full rounded-full pl-9 py-2")}
                />
                {query && (
                  <button onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-sun-muted hover:text-sun-dark">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </label>
              <label className="relative" title={`Sort: ${sortDef.label}`}>
                <ArrowUpDown className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-sun-dark" />
                <select value={sortKey} onChange={(e) => setSortKey(e.target.value)} aria-label="Sort models" className={cn(field, "appearance-none rounded-full py-2 pl-8 pr-3 w-9 sm:w-auto sm:max-w-[200px] text-transparent sm:text-sun-dark")}>
                  {SORT_GROUPS.map((g) => (
                    <optgroup key={g} label={g}>
                      {SORTS.filter((x) => x.group === g).map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
              <button onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} aria-label="Filters" title="Filters" className={cn(iconBtn, showFilters && "bg-sun-dark text-sun-bg border-sun-dark", "relative")}>
                <SlidersHorizontal className="h-4 w-4" />
                {activeFilters > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-sun-orange px-1 text-[10px] font-bold text-white">{activeFilters}</span>}
              </button>
              <div className="hidden sm:inline-flex rounded-full border border-glass-card-border p-0.5" role="group" aria-label="Layout">
                {([["carousel", GalleryHorizontal], ["grid", LayoutGrid]] as const).map(([v, Icon]) => (
                  <button
                    key={v}
                    onClick={() => setView(v)}
                    aria-pressed={view === v}
                    aria-label={v === "carousel" ? "Rows" : "Grid"}
                    title={v === "carousel" ? "Rows" : "Grid"}
                    className={cn("rounded-full p-1.5 transition-colors", view === v ? "bg-sun-dark text-sun-bg" : "text-sun-muted hover:text-sun-dark")}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
              {lab === "all" && (
                <button onClick={toggleDash} aria-expanded={dashOpen} aria-controls="models-dash" aria-label="Dashboard" title="Dashboard: latest, leaders, records" className={cn(iconBtn, dashOpen && "bg-sun-dark text-sun-bg border-sun-dark")}>
                  <LayoutDashboard className="h-4 w-4" />
                </button>
              )}
              <button
                onClick={() => { setPulls((n) => n + 1); void check(); }}
                disabled={status.state === "checking"}
                aria-label="Check for new releases"
                title={`Check for new releases. ${statusText}`}
                className={cn(iconBtn, status.state === "failed" && "border-sun-coral text-sun-coral-text")}
              >
                <RefreshCw className={cn("h-4 w-4", status.state === "checking" && "animate-spin")} />
              </button>
              <span aria-live="polite" className="hidden 2xl:inline whitespace-nowrap pl-1 text-[11px] text-sun-muted">{statusText}</span>
            </div>

            {/* Phones and tablets: access and labs as chips */}
            <div className="lg:hidden flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
              {(["all", "paid", "open-weight", "open-source"] as const).map((a) => (
                <button key={a} onClick={() => setAccess(a)} className={pill(access === a)} aria-pressed={access === a}>
                  {a === "all" ? "All access" : ACCESS_LABEL[a]} <span className="opacity-60">{counts[a]}</span>
                </button>
              ))}
            </div>
            <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
              <LabViewSwitch lab={lab} labView={labView} onLabView={showLabView} allCount={matching.length} favCount={countFavourites(currentFavs)} className="shrink-0" />
              {labs.filter((l) => l.matches > 0).map((l) => (
                <button key={l.key} onClick={() => pickLab(l.key)} className={pill(lab === l.key)}>
                  {providerName(l.key)} <span className="opacity-60">{l.matches}</span>
                </button>
              ))}
            </div>

            {showFilters && (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-glass-card-border bg-sun-surface p-3 text-xs">
                <select value={tier} onChange={(e) => setTier(e.target.value as Tier | "all")} aria-label="Tier" className={field}>
                  <option value="all">Any tier</option>
                  {(Object.keys(TIER_LABEL) as Tier[]).map((t) => <option key={t} value={t}>{TIER_LABEL[t]}</option>)}
                </select>
                <select value={modality} onChange={(e) => setModality(e.target.value)} aria-label="Modality" className={field}>
                  <option value="any">Any modality</option>
                  <option value="vision">Vision input</option>
                  <option value="video">Video input</option>
                  <option value="audio">Audio in / out</option>
                  <option value="image-out">Generates images</option>
                </select>
                <select value={within} onChange={(e) => setWithin(Number(e.target.value))} aria-label="Released within" className={field}>
                  <option value={0}>Released any time</option>
                  <option value={7}>Last 7 days</option>
                  <option value={30}>Last 30 days</option>
                  <option value={90}>Last 90 days</option>
                  <option value={365}>Last year</option>
                </select>
                <label className="inline-flex items-center gap-1.5 text-sun-dark">
                  <input type="checkbox" checked={reasoningOnly} onChange={(e) => setReasoningOnly(e.target.checked)} className="accent-[var(--sun-orange)]" />
                  Reasoning
                </label>
                <label className="inline-flex items-center gap-1.5 text-sun-dark">
                  <input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} className="accent-[var(--sun-orange)]" />
                  Free tier
                </label>
                {activeFilters > 0 && (
                  <button onClick={resetFilters} className="ml-auto font-semibold text-sun-dark hover:text-sun-amber">Reset all ✕</button>
                )}
              </div>
            )}
          </div>
        )}

        {tab === "models" && lab === "all" && dashOpen && (
          <div ref={dashRef} id="models-dash" className="mt-4">
            <Dashboard models={models} labs={allLabs} now={now} onModel={openDetail} onLab={pickLab} />
          </div>
        )}

        {tab === "find" && (
          <Finder models={models} asked={findAsk} setAsked={setFindAsk} filters={findFilters} setFilters={setFindFilters} menu={findMenu} renderCard={(m, list) => card(m, list, { metric: undefined })} />
        )}
        {tab === "benchmarks" && (
          <Benchmarks category={benchCat} setCategory={setBenchCat} onModel={(id, ids) => openDetail(id, ids.flatMap((i) => models.find((m) => m.id === i) ?? []))} />
        )}
        {tab === "news" && <News feeds={feeds} models={models} sources={newsSources} topic={newsTopic} menu={newsMenu} onModel={openDetail} />}

        <div ref={belowRef} hidden={tab !== "models"} className="mt-6 space-y-8 [&[hidden]]:hidden">
          {lab === "all" && labView === "favourites" ? (
            <FavouritesView
              favs={currentFavs}
              defaults={defaults}
              models={models}
              sections={access === "all" ? SECTIONS : [access]}
              rows={(sec, labKey) => (byLab.get(labKey) ?? []).filter((m) => m.access === sec)}
              renderModels={(label, list) =>
                view === "grid" ? (
                  <div className="grid sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">{list.map((m) => card(m, list, { showLab: false }))}</div>
                ) : (
                  <Carousel label={label}>{list.slice(0, ROW_MAX).map((m) => card(m, list, { className: SLIDE, showLab: false }))}</Carousel>
                )
              }
              onChange={changeFavs}
              onViewLab={pickLab}
            />
          ) : lab === "all" ? (
            matching.length === 0 ? emptyState : view === "grid" ? (
              <section>
                <h2 className="text-lg font-bold text-sun-dark mb-3">{matching.length} models</h2>
                <div className="grid sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">{matching.map((m) => card(m, matching))}</div>
              </section>
            ) : (
              <>
                <section>
                  <div className="flex items-baseline gap-3 mb-3">
                    <h2 className="text-lg font-bold text-sun-dark">Latest releases</h2>
                    <span className="text-xs text-sun-muted">across all labs, newest first · lab rows below: {sortDef.label.toLowerCase()}</span>
                  </div>
                  <Carousel label="Latest releases">{latest.map((m) => card(m, latest, { className: SLIDE }))}</Carousel>
                </section>
                {labQuery && labs.length === 0 && <p className="text-sm text-sun-muted">No lab matches &quot;{labQuery}&quot;.</p>}
                {labs.filter((l) => byLab.has(l.key)).map((l) => (
                  <section key={l.key} className="[content-visibility:auto] [contain-intrinsic-size:auto_440px]">
                    <div className="flex items-center gap-3 mb-3">
                      <Monogram lab={l.key} />
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-sun-dark leading-tight">{providerName(l.key)}</h2>
                        <div className="text-[11px] text-sun-muted">
                          {l.matches} model{l.matches === 1 ? "" : "s"} · {labSubline(l, labSort, labBench.bench)}
                          {l.fresh > 0 && <span className="text-sun-coral-text font-semibold"> · {l.fresh} new</span>}
                        </div>
                      </div>
                      <div className="group ml-auto flex items-center gap-1">
                        <StarButton on={isFavourite(currentFavs, l.key)} name={providerName(l.key)} onClick={() => toggleStar(l.key)} className="opacity-100" />
                        <button onClick={() => pickLab(l.key)} className="text-xs font-semibold text-sun-dark hover:text-sun-amber whitespace-nowrap">
                          View all →
                        </button>
                      </div>
                    </div>
                    <Carousel label={providerName(l.key)}>
                      {byLab.get(l.key)!.slice(0, ROW_MAX).map((m) => card(m, byLab.get(l.key)!, { className: SLIDE, showLab: false }))}
                      {l.matches > ROW_MAX && (
                        <button
                          onClick={() => pickLab(l.key)}
                          className={cn(SLIDE, "rounded-xl border border-dashed border-glass-card-border text-sm font-semibold text-sun-dark hover:border-sun-yellow hover:bg-sun-surface")}
                        >
                          View all {l.matches} →
                        </button>
                      )}
                    </Carousel>
                  </section>
                ))}
              </>
            )
          ) : (
            <section>
              <div className="flex items-center gap-4 mb-5">
                <Monogram lab={lab} size="lg" />
                <div className="min-w-0">
                  <h2 className="text-2xl font-bold text-sun-dark leading-tight">{providerName(lab)}</h2>
                  {selectedLab && (
                    <div className="text-xs text-sun-muted">
                      {labModels.length} of {selectedLab.total} models shown · latest release {fmtDate(selectedLab.newest)}
                    </div>
                  )}
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <button
                    onClick={() => toggleStar(lab)}
                    aria-pressed={isFavourite(currentFavs, lab)}
                    className={cn(pill(false), "inline-flex items-center gap-1.5")}
                  >
                    <Star className={cn("h-3.5 w-3.5", isFavourite(currentFavs, lab) && "fill-current text-sun-orange")} />
                    {isFavourite(currentFavs, lab) ? "Favourite" : "Add to favourites"}
                  </button>
                  <button onClick={() => pickLab("all")} className={pill(false)}>All labs</button>
                </div>
              </div>
              {labModels.length === 0 ? emptyState : view === "carousel" ? (
                <Carousel label={providerName(lab)}>{labModels.map((m) => card(m, labModels, { className: SLIDE, showLab: false }))}</Carousel>
              ) : (
                <div className="grid sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">{labModels.map((m) => card(m, labModels, { showLab: false }))}</div>
              )}
            </section>
          )}

          {/* Sources */}
          <section className="rounded-2xl border border-glass-card-border bg-sun-surface p-5 text-xs text-sun-muted space-y-2">
            <p>
              <b className="text-sun-dark">Access types.</b> <b>Paywalled</b>: API only, weights closed. <b>Open weight</b>: weights
              downloadable under a custom license (use limits apply). <b>Open source</b>: weights under an OSI license such as Apache-2.0 or MIT.
            </p>
            <p>
              <b className="text-sun-dark">Where this comes from.</b> On every visit your browser reads the public model catalog from{" "}
              <a className="underline" href="https://openrouter.ai/models" target="_blank" rel="noopener noreferrer">OpenRouter</a>{" "}
              and license and parameter counts from{" "}
              <a className="underline" href="https://huggingface.co/models" target="_blank" rel="noopener noreferrer">Hugging Face</a>. Nothing about you is sent.
              If the check fails, you see the snapshot from {fmtDate(Date.parse(seed.generatedAt) / 1000)}. &quot;Released&quot; is the date a
              model became available on OpenRouter; tiers are inferred from names and sizes; closed labs rarely publish parameter counts.
            </p>
            <p>
              <b className="text-sun-dark">Benchmarks.</b> Scores are Epoch AI&apos;s independent runs (CC BY 4.0), one current benchmark per skill:{" "}
              {BENCHMARKS.map((b) => `${b.label} = ${b.bench}`).join(", ")}. They refresh with each site update, not on every visit, and a
              model Epoch hasn&apos;t run shows no score. &quot;Popularity&quot; is Hugging Face downloads and likes, so it covers open models only;
              no lab publishes user counts. More leaderboards:{" "}
              <a className="underline" href="https://lmarena.ai/leaderboard" target="_blank" rel="noopener noreferrer">LMArena</a>,{" "}
              <a className="underline" href="https://artificialanalysis.ai/leaderboards/models" target="_blank" rel="noopener noreferrer">Artificial Analysis</a>,{" "}
              <a className="underline" href="https://epoch.ai/benchmarks" target="_blank" rel="noopener noreferrer">Epoch AI</a>. How to read them:{" "}
              <Link className="underline" href="/learn/evaluation/notes-02-contamination-and-leaderboards/">Contamination &amp; Leaderboards</Link>.
            </p>
          </section>
        </div>
      </div>

      {/* Undo for the last favourites change */}
      {undo && (
        <div role="status" className={cn("fixed left-1/2 z-40 -translate-x-1/2 flex items-center gap-3 rounded-full bg-sun-dark px-4 py-2.5 text-sm text-sun-bg shadow-glass-lg", compared.length ? "bottom-20" : "bottom-6")}>
          <span>{undo.message}</span>
          <button onClick={undoFavs} className="inline-flex items-center gap-1 font-semibold text-sun-gold hover:underline">
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </button>
          <button onClick={() => setUndo(null)} aria-label="Dismiss" className="opacity-60 hover:opacity-100"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {/* Compare tray */}
      {compared.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-30 border-t border-sun-line bg-glass-nav-bg backdrop-blur-glass-md">
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto">
            <span className="text-xs font-semibold text-sun-dark shrink-0">Compare ({compared.length}/{MAX_COMPARE}):</span>
            {compared.map((m) => (
              <span key={m.id} className="inline-flex items-center gap-1.5 rounded-full border border-glass-card-border bg-sun-surface pl-1 pr-2 py-0.5 text-[11px] text-sun-dark shrink-0">
                <Monogram lab={m.provider} size="sm" />
                {shortName(m)}
                <button onClick={() => toggleCompare(m.id)} aria-label={`Remove ${m.name}`} className="hover:text-sun-coral-text">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <div className="flex-1" />
            {compared.length > 0 && <button onClick={() => setCompare([])} className="text-xs text-sun-muted hover:text-sun-dark shrink-0">Clear</button>}
            <button
              onClick={() => setCompareOpen(true)}
              disabled={compared.length < 2}
              className="rounded-full bg-sun-dark text-sun-bg px-4 py-1.5 text-xs font-semibold hover:opacity-85 disabled:opacity-50 shrink-0"
            >
              {compared.length < 2 ? "Pick 2+ to compare" : "Compare side by side"}
            </button>
          </div>
        </div>
      )}

      {/* Model detail: centred spotlight, full-screen stage so neighbours can sit either side */}
      <Sheet open={!!detail} onOpenChange={(open) => !open && setSpot(null)}>
        <SheetContent
          side="center"
          className="m-0 h-full max-h-none w-full max-w-none sm:max-w-none rounded-none border-0 bg-transparent shadow-none p-0 overflow-hidden [&>button:last-child]:hidden"
        >
          {detail && (
            <Spotlight
              list={spotList}
              index={spotIndex}
              onIndex={(i) => setSpot((s) => s && { ...s, id: spotList[i].id })}
              onClose={() => setSpot(null)}
              center={
                <ModelDetail
                  m={detail}
                  isNew={isNew(detail)}
                  more={models.filter((o) => o.provider === detail.provider && o.id !== detail.id).slice(0, 6)}
                  comparing={compare.includes(detail.id)}
                  compareFull={compare.length >= MAX_COMPARE}
                  onCompare={toggleCompare}
                  onOpen={(id) => openDetail(id, models.filter((o) => o.provider === detail.provider))}
                />
              }
              side={(m) => card(m, spotList, { onOpen: (id) => setSpot((s) => s && { ...s, id }) })}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Compare */}
      <Sheet open={compareOpen} onOpenChange={setCompareOpen}>
        <SheetContent side="center" className="sm:max-w-6xl overflow-y-auto bg-sun-bg">
          <SheetTitle className="text-sun-dark">Compare models</SheetTitle>
          <SheetDescription className="text-xs text-sun-muted mb-3">The best value in each row is highlighted where higher or lower is clearly better.</SheetDescription>
          <CompareTable models={compared} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
