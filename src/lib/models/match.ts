import MiniSearch from "minisearch";
import type { Access, BenchKey, Model } from "./normalize";

// "Find a model": a plain-words task -> a ranked shortlist with reasons. Pure, unit-tested in
// scripts/models-normalize.test.mjs. Keyword rules spot the needs, MiniSearch fuzzy-matches the
// rest against names and descriptions, benchmarks / price / context / recency rank the pool.
// ponytail: regex intent rules; swap findModels() for an LLM call once the site has a backend.

export type NeedKey =
  | "imagegen" | "vision" | "audio" | "video" | "files" | "open" | "free"
  | "cheap" | "fast" | "best" | "long" | BenchKey;

interface Rule {
  key: NeedKey;
  label: string;
  re: RegExp;
  /** hard need: models without it are dropped */
  must?: (m: Model) => boolean;
}

const RULES: Rule[] = [
  { key: "imagegen", label: "Makes images", re: /\b(generate|create|make|draw|design|render)\w*\b.{0,30}\b(images?|pictures?|art|logos?|illustrations?|icons?|posters?)\b|\btext[- ]to[- ]image\b/, must: (m) => m.output.includes("image") },
  { key: "vision", label: "Reads images", re: /\b(images?|photos?|pictures?|screenshots?|scans?|scanned|diagrams?|charts?|visual|vision|ocr|receipts?|invoices?|handwrit\w*)\b/, must: (m) => m.input.includes("image") },
  { key: "audio", label: "Hears audio", re: /\b(audio|speech|voice|podcasts?|transcri\w*|recordings?|calls?)\b/, must: (m) => m.input.includes("audio") },
  { key: "video", label: "Watches video", re: /\b(videos?|footage|clips?)\b/, must: (m) => m.input.includes("video") },
  { key: "files", label: "Reads PDFs", re: /\bpdfs?\b/, must: (m) => m.input.includes("file") },
  { key: "open", label: "Open weights", re: /\b(open[- ]?(source|weights?)|self[- ]?host\w*|on[- ]?prem\w*|locally|local|offline|air[- ]?gapped|fine[- ]?tun\w*|own (servers?|hardware|gpus?)|data (can't|cannot|must not) leave)\b/, must: (m) => m.hf !== null },
  { key: "free", label: "Free tier", re: /\b(free|no cost|zero cost|without paying)\b(?!-)/, must: (m) => m.free },
  { key: "cheap", label: "Low cost", re: /\b(cheap\w*|budget|low[- ]cost|inexpensive|affordable|cost[- ]effective|high[- ]volume|at scale|bulk|millions of|thousands of)\b/ },
  { key: "fast", label: "Fast", re: /\b(fast|faster|quick\w*|real[- ]?time|low[- ]latency|latency|instant\w*|autocomplete|live chat|chatbot)\b/ },
  { key: "best", label: "Most capable", re: /\b(best|smartest|frontier|hardest|most capable|state[- ]of[- ]the[- ]art|sota|complex|difficult|accuracy matters)\b/ },
  { key: "long", label: "Long context", re: /\b(long (documents?|context|reports?|files?)|large (documents?|files?|codebases?)|entire|whole|books?|novels?|codebases?|monorepos?|hundreds of pages|\d+\s?(k|m) tokens)\b/ },
  { key: "coding", label: "Coding", re: /\b(code|coding|coder|program\w*|developers?|debug\w*|refactor\w*|bugs?|python|javascript|typescript|rust|java|sql|software|pull requests?|unit tests?|repos?)\b/ },
  { key: "agents", label: "Tool use & agents", re: /\b(agents?|agentic|tools?|tool[- ]?(use|calling|calls)|function[- ]calling|automat\w*|workflows?|browse\w*|browsing|mcp|multi[- ]step|apis?)\b/ },
  { key: "reasoning", label: "Reasoning", re: /\b(reason\w*|logic\w*|plan\w*|analy[sz]\w*|research\w*|scien\w*|think\w*|legal|medical|diagnos\w*)\b/ },
  { key: "math", label: "Math", re: /\b(math\w*|calculus|algebra|equations?|proofs?|statistic\w*|olympiad|arithmetic)\b/ },
  { key: "knowledge", label: "Knowledge", re: /\b(facts?|factual|trivia|question answering|knowledge|encyclopedi\w*|hallucinat\w*)\b/ },
];

/** The hard needs' tests, for model counts in the task menu */
export const NEED_TEST = Object.fromEntries(RULES.flatMap((r) => (r.must ? [[r.key, r.must]] : []))) as Partial<Record<NeedKey, (m: Model) => boolean>>;
export const NEED_LABEL = Object.fromEntries(RULES.map((r) => [r.key, r.label])) as Record<NeedKey, string>;
const BENCH_NEEDS = new Set<NeedKey>(["coding", "agents", "reasoning", "math", "knowledge", "vision", "abstraction"]);
const BENCH_LABEL: Partial<Record<BenchKey, string>> = { coding: "Coding", agents: "Agents", reasoning: "Reasoning", math: "Math", knowledge: "Knowledge", vision: "Multimodal" };

/** The needs a description asks for, in rule order. */
export function detectNeeds(text: string): NeedKey[] {
  const t = text.toLowerCase();
  const found = RULES.filter((r) => r.re.test(t)).map((r) => r.key);
  // "draw a logo from this photo" still means image out; plain "images" without "make" means image in
  return found.includes("imagegen") ? found.filter((k) => k !== "vision" || /\b(from|of|in) (this|my|a|an|the) (photo|image|picture|screenshot)/.test(t)) : found;
}

// Words that carry no model meaning, kept out of the fuzzy text match
const STOP = new Set("about across after all also any a an and are as at be best build but by can do does for from get good has have help how i in is it its like me model models my need of on or our should so than that the this to use using want we what which will with would you your into lot lots more most much some such them then there these they very out up just off over".split(" "));

// ---------- filters: narrow the pool before ranking ----------

/** Agent kits. Any kit can drive a model with tool calling through OpenRouter's OpenAI-compatible API;
 *  "native" means the lab's own kit for its own models. Per-kit testing beyond that isn't published. */
export const AGENT_KITS: [string, string, string | null][] = [
  ["any", "Any agent kit (tool calling)", null],
  ["openai", "OpenAI Agents SDK (native)", "openai"],
  ["google", "Google ADK (native)", "google"],
  ["anthropic", "Claude Agent SDK (native)", "anthropic"],
];

export interface FindFilters {
  access: Access | "all";
  host: string; // "" = anywhere
  lab: string; // provider key, "" = any
  kit: string; // AGENT_KITS key, "" = none
  tools: boolean;
  structured: boolean;
  reasoning: boolean;
  weights: boolean; // weights published
  local: boolean; // weights, and small enough for one GPU
  maxPrice: number; // USD per 1M input tokens, 0 = any
  minContext: number; // tokens, 0 = any
  within: number; // released in the last N days, 0 = any
}
export const NO_FILTERS: FindFilters = {
  access: "all", host: "", lab: "", kit: "", tools: false, structured: false, reasoning: false, weights: false, local: false, maxPrice: 0, minContext: 0, within: 0,
};
// ponytail: "one GPU" = 32B params or fewer (fits a 24-48GB card quantized); real fit depends on quantization and context
export const LOCAL_MAX_PARAMS = 32e9;

export const countFilters = (f: FindFilters) =>
  (Object.keys(NO_FILTERS) as (keyof FindFilters)[]).filter((k) => f[k] !== NO_FILTERS[k]).length;

export function filterFn(f: FindFilters, now = Date.now() / 1000): (m: Model) => boolean {
  const kitLab = AGENT_KITS.find(([k]) => k === f.kit)?.[2];
  return (m) =>
    (f.access === "all" || m.access === f.access) &&
    (!f.host || !!m.hosts?.includes(f.host)) &&
    (!f.lab || m.provider === f.lab) &&
    (!f.kit || (m.tools && (!kitLab || m.provider === kitLab))) &&
    (!f.tools || m.tools) &&
    (!f.structured || m.structured) &&
    (!f.reasoning || m.reasoning) &&
    (!f.weights || m.hf !== null) &&
    (!f.local || (m.hf !== null && m.params !== null && m.params <= LOCAL_MAX_PARAMS)) &&
    (!f.maxPrice || (m.priceIn !== null && m.priceIn <= f.maxPrice)) &&
    (!f.minContext || (m.context ?? 0) >= f.minContext) &&
    (!f.within || now - m.created <= f.within * 86400);
}

export interface Match {
  model: Model;
  score: number;
  reasons: string[];
}

const DAY = 86400;
/** Why a model passed the filters that are on, in the shortlist's own words */
function filterReasons(m: Model, f: FindFilters): string[] {
  const r: string[] = [];
  if (f.kit || f.tools) r.push("Tool calling");
  if (f.structured) r.push("Structured output");
  if (f.local && m.params) r.push(`${+(m.params / 1e9).toFixed(1)}B params, fits one GPU`);
  return r;
}
/** "Qwen: Qwen4 Max" -> "Qwen", or the provider key when the name has no lab prefix */
const labLabel = (m: Model) => (m.name.includes(": ") ? m.name.split(": ")[0] : m.provider);
/** Labs the text names, by provider key ("qwen", "mistralai") or the lab prefix of a model name ("Claude" is not one, "Anthropic" is) */
export function namedLabs(text: string, models: Model[]): string[] {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9.-]+/g, " ")} `;
  const labs = new Set<string>();
  for (const m of models) {
    const names = [m.provider, labLabel(m).toLowerCase(), m.provider.replace(/ai$/, "")].filter((n) => n.length > 2);
    if (names.some((n) => t.includes(` ${n} `))) labs.add(m.provider);
  }
  return [...labs];
}
const blended = (m: Model) => (m.priceIn === null || m.priceOut === null ? null : (3 * m.priceIn + m.priceOut) / 4);
const money = (n: number) => (n === 0 ? "free" : `$${n < 1 ? +n.toFixed(3) : +n.toFixed(2)}`);
const tokens = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1e3)}K`);

/**
 * Rank `models` for a plain-words task. `needs` defaults to what detectNeeds() finds, so the page
 * can pass an edited list when the person drops a wrong guess. `now` is unix seconds.
 */
export function findModels(
  text: string,
  models: Model[],
  opts: { needs?: NeedKey[]; now?: number; limit?: number; filters?: FindFilters } = {},
): Match[] {
  const needs = new Set(opts.needs ?? detectNeeds(text));
  const now = opts.now ?? Date.now() / 1000;
  const hard = RULES.filter((r) => r.must && needs.has(r.key));
  const labs = namedLabs(text, models);
  const filtered = opts.filters && countFilters(opts.filters) ? filterFn(opts.filters, now) : null;
  // Text-out models only, unless images were asked for
  const pool = models.filter((m) =>
    (needs.has("imagegen") || m.output.includes("text")) && hard.every((r) => r.must!(m)) && (!labs.length || labs.includes(m.provider)) && (!filtered || filtered(m)));
  if (!pool.length) return [];

  // Fuzzy text match on what the rules did not already read ("own GPUs", "high volume" are needs, not
  // names); skill words stay, since "coder" or "agentic" in a name or description is a real match
  const rest = RULES.filter((r) => !BENCH_NEEDS.has(r.key)).reduce((t, r) => t.replace(new RegExp(r.re.source, "g"), " "), text.toLowerCase());
  const words = rest.match(/[a-z0-9][a-z0-9.+-]*/g)?.filter((w) => !STOP.has(w) && w.length > 1) ?? [];
  const relevance = new Map<string, { score: number; terms: string[] }>();
  if (words.length) {
    const index = new MiniSearch<Model>({ fields: ["name", "description", "provider"], storeFields: [] });
    index.addAll(pool);
    const hits = index.search(words.join(" "), { fuzzy: (t) => (t.length >= 5 ? 0.2 : false), prefix: (t) => t.length >= 4, boost: { name: 3, provider: 2 } });
    const top = hits[0]?.score ?? 1;
    for (const h of hits) relevance.set(h.id as string, { score: h.score / top, terms: h.terms });
  }
  // Filters alone are a valid ask: rank what passes on general strength and recency
  if (!needs.size && !relevance.size && !filtered) return [];

  // Per-benchmark best score, so a skill is scored 0-1 against the leader
  const benchMax: Partial<Record<BenchKey, number>> = {};
  for (const m of pool) for (const [k, v] of Object.entries(m.bench ?? {}) as [BenchKey, number][]) benchMax[k] = Math.max(benchMax[k] ?? 0, v);
  const maxCtx = Math.max(...pool.map((m) => m.context ?? 0), 1);

  const ranked = pool.map((m): Match => {
    const reasons: string[] = [];
    let score = 0;
    const benches = Object.entries(m.bench ?? {}) as [BenchKey, number][];
    const quality = benches.length ? benches.reduce((s, [k, v]) => s + v / (benchMax[k] || 1), 0) / benches.length : 0;
    const rel = relevance.get(m.id);
    if (rel) {
      score += 1.5 * rel.score;
      if (rel.score > 0.3) reasons.push(`Matches "${rel.terms.slice(0, 3).join('", "')}"`);
    }
    if (labs.length) reasons.push(`From ${labLabel(m)}`);
    for (const r of hard) reasons.push(r.key === "open" && m.license ? `Open weights (${m.license})` : r.label);

    for (const k of needs) {
      if (!BENCH_NEEDS.has(k)) continue;
      const v = m.bench?.[k as BenchKey];
      if (v !== undefined && benchMax[k as BenchKey]) {
        score += 2 * (v / benchMax[k as BenchKey]!);
        if (BENCH_LABEL[k as BenchKey]) reasons.push(`${BENCH_LABEL[k as BenchKey]} benchmark ${+v.toFixed(1)}%`);
      }
    }
    if (needs.has("reasoning") || needs.has("math")) if (m.reasoning) { score += 0.5; reasons.push("Thinks before answering"); }
    const price = blended(m);
    if (needs.has("cheap") && price !== null) {
      score += 1.5 / (1 + price);
      reasons.push(`${money(m.priceIn!)} in / ${money(m.priceOut!)} out per 1M tokens`);
    }
    if (needs.has("fast")) {
      score += m.tier === "fast" ? 1 : m.tier === "balanced" ? 0.3 : 0;
      if (m.tier === "fast") reasons.push("Fast, small tier");
    }
    if (needs.has("best")) {
      score += (m.tier === "flagship" ? 0.8 : 0) + quality;
      if (m.tier === "flagship") reasons.push("Flagship tier");
    }
    if (needs.has("long") && m.context) {
      score += 1.5 * (Math.log(m.context) / Math.log(maxCtx));
      if (m.context >= 200_000) reasons.push(`${tokens(m.context)} token context`);
    }
    // Open models: the ones people actually download first
    if (needs.has("open") && m.downloads) score += 0.15 * Math.log10(1 + m.downloads);
    if (!score && !hard.length && !filtered) return { model: m, score: 0, reasons };
    score += 0.5 * quality; // a little general strength, from whatever benchmarks it has
    if (filtered && opts.filters) reasons.push(...filterReasons(m, opts.filters));
    // Newer models win ties; nothing older than 18 months gets the bonus
    score += 0.8 * Math.max(0, 1 - (now - m.created) / (540 * DAY));
    return { model: m, score, reasons };
  });

  return ranked
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || b.model.created - a.model.created)
    .slice(0, opts.limit ?? 9);
}
