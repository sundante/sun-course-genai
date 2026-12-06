// Model Tracker (/models) data layer. Pure functions only, shared by the page (in the browser),
// scripts/build-models-seed.mjs and normalize.test.ts - keep it free of imports so plain
// `node` can load it.

export type Access = "paid" | "open-weight" | "open-source";
export type Tier = "flagship" | "balanced" | "fast";

export interface Model {
  id: string;
  name: string;
  description: string;
  provider: string; // key, e.g. "openai"
  created: number; // unix seconds, when the model went live on OpenRouter
  context: number | null;
  maxOutput: number | null;
  priceIn: number | null; // USD per 1M input tokens
  priceOut: number | null; // USD per 1M output tokens
  free: boolean; // a free variant exists
  input: string[];
  output: string[];
  reasoning: boolean;
  tools: boolean; // function / tool calling - what agent kits need
  structured: boolean; // structured (JSON schema) output
  hosts?: string[]; // where it is served, e.g. "amazon-bedrock", "groq" (build time, OpenRouter endpoints)
  cutoff: string | null;
  hf: string | null; // Hugging Face repo id, set when weights are published
  license: string | null;
  params: number | null; // total parameters
  activeParams: number | null; // active parameters (MoE)
  downloads: number | null; // Hugging Face, last 30 days (open models only)
  likes: number | null;
  access: Access;
  tier: Tier;
  bench?: Partial<Record<BenchKey, number>>; // percent, from Epoch AI (build time)
}

export interface Seed {
  generatedAt: string;
  models: Model[];
}

/** The fields of OpenRouter's /api/v1/models entries this page reads. */
export interface OpenRouterModel {
  id: string;
  name: string;
  description?: string;
  created: number;
  hugging_face_id?: string | null;
  is_open_weight?: boolean;
  context_length?: number | null;
  knowledge_cutoff?: string | null;
  architecture?: { input_modalities?: string[]; output_modalities?: string[] };
  pricing?: { prompt?: string; completion?: string };
  top_provider?: { max_completion_tokens?: number | null };
  supported_parameters?: string[];
}

/** One current, widely-run benchmark per skill, from Epoch AI's public data (CC BY 4.0). Scores are
 *  fetched by scripts/build-models-seed.mjs - Epoch's download blocks browser requests. */
export const BENCHMARKS = [
  { key: "coding", label: "Coding", bench: "SciCode", file: "scicode_external.csv", col: "Score" },
  { key: "agents", label: "Tool use & agents", bench: "APEX-Agents", file: "apex_agents_external.csv", col: "Pass@1 score" },
  { key: "vision", label: "Multimodal", bench: "Blueprint-Bench 2", file: "blueprint_bench_2_external.csv", col: "Score" },
  { key: "reasoning", label: "Reasoning", bench: "GPQA Diamond", file: "gpqa_diamond.csv", col: "Best score (across scorers)" },
  { key: "math", label: "Math", bench: "OTIS Mock AIME", file: "otis_mock_aime_2024_2025.csv", col: "Best score (across scorers)" },
  { key: "knowledge", label: "Knowledge", bench: "SimpleQA Verified", file: "simpleqa_verified.csv", col: "Best score (across scorers)" },
  { key: "abstraction", label: "Novel problems", bench: "ARC-AGI-2", file: "arc_agi_2_external.csv", col: "Score" },
] as const;
export type BenchKey = (typeof BENCHMARKS)[number]["key"];
export const EPOCH_URL = "https://epoch.ai/data/benchmark_data.zip";

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** Epoch "Model version" -> match key: drops the effort suffix ("_xhigh") and date stamp ("-20250929"),
 *  then punctuation, so "claude-opus-4-7_max" meets OpenRouter's "anthropic/claude-opus-4.7". */
// ponytail: exact match on squashed ids/names; a model Epoch names differently is simply unscored
export const epochKey = (version: string) => squash(version.replace(/_[a-z]+$/i, "").replace(/-?\d{8}$/, "").split("/").pop()!);
/** The keys a model can be matched on: its OpenRouter slug and its name without the lab prefix. */
export const modelKeys = (m: Pick<Model, "id" | "name">) => [squash(m.id.split("/")[1] ?? m.id), squash(m.name.replace(/^[^:]+:\s*/, ""))];

export const OPENROUTER_URL = "https://openrouter.ai/api/v1/models";
export const endpointsUrl = (id: string) => `${OPENROUTER_URL}/${id}/endpoints`;

/** Hosts serving a model, from OpenRouter's /models/<id>/endpoints: "google-vertex/global" -> "google-vertex" */
export function parseEndpoints(json: unknown): string[] {
  const eps = (json as { data?: { endpoints?: { tag?: string; provider_name?: string }[] } })?.data?.endpoints ?? [];
  const keys = eps.map((e) => (e.tag ?? e.provider_name ?? "").split("/")[0].toLowerCase().replace(/\s+/g, "-")).filter(Boolean);
  return [...new Set(keys)].sort();
}

const HOST_NAMES: Record<string, string> = {
  "amazon-bedrock": "Amazon Bedrock",
  "google-vertex": "Google Vertex AI",
  "google-ai-studio": "Google AI Studio",
  azure: "Microsoft Azure",
  openai: "OpenAI API",
  anthropic: "Anthropic API",
  groq: "Groq",
  cerebras: "Cerebras",
  "together": "Together AI",
  fireworks: "Fireworks",
  deepinfra: "DeepInfra",
  cloudflare: "Cloudflare Workers AI",
  sambanova: "SambaNova",
  nebius: "Nebius",
  novita: "Novita",
  mistral: "Mistral API",
  deepseek: "DeepSeek API",
  xai: "xAI API",
  alibaba: "Alibaba Cloud",
  "claude-on-aws": "Claude on AWS",
  "z-ai": "Z.ai API",
  siliconflow: "SiliconFlow",
  digitalocean: "DigitalOcean",
  coreweave: "CoreWeave",
  primeintellect: "Prime Intellect",
  akashml: "AkashML",
  baidu: "Baidu Qianfan",
  cohere: "Cohere API",
  moonshotai: "Moonshot AI API",
  minimax: "MiniMax API",
};
export const hostName = (key: string) => HOST_NAMES[key] ?? key.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
export const hfUrl = (repo: string) => `https://huggingface.co/api/models/${repo}`;

export const ACCESS_LABEL: Record<Access, string> = {
  paid: "Paywalled",
  "open-weight": "Open weight",
  "open-source": "Open source",
};

export const TIER_LABEL: Record<Tier, string> = {
  flagship: "Flagship",
  balanced: "Balanced",
  fast: "Fast / small",
};

const PROVIDER_NAMES: Record<string, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
  qwen: "Qwen (Alibaba)",
  mistralai: "Mistral AI",
  "z-ai": "Z.ai",
  deepseek: "DeepSeek",
  meta: "Meta",
  nvidia: "NVIDIA",
  "x-ai": "xAI",
  tencent: "Tencent",
  moonshotai: "Moonshot AI",
  minimax: "MiniMax",
  amazon: "Amazon",
  cohere: "Cohere",
  microsoft: "Microsoft",
  perplexity: "Perplexity",
  xiaomi: "Xiaomi",
  "bytedance-seed": "ByteDance Seed",
  baidu: "Baidu",
  "ibm-granite": "IBM",
  liquid: "Liquid AI",
  ai21: "AI21 Labs",
  stepfun: "StepFun",
  inclusionai: "inclusionAI (Ant)",
  thinkingmachines: "Thinking Machines",
  sakana: "Sakana AI",
  upstage: "Upstage",
  "allenai": "Ai2",
};

// Route-only providers on OpenRouter, not model builders
const SKIP_PROVIDERS = new Set(["openrouter"]);

export function providerName(key: string): string {
  return PROVIDER_NAMES[key] ?? key.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

// Licenses approved by the OSI (or equivalent open data licenses). Anything else with published
// weights - Llama, Gemma, Qwen research, OpenRAIL, "other" - counts as open weight.
const OPEN_SOURCE_LICENSE = /^(apache-2\.0|mit|bsd(-\d-clause)?|mpl-2\.0|[al]?gpl(-\d\.\d)?|isc|cc-by-4\.0|cc0-1\.0|unlicense)$/i;

export function classifyAccess(hf: string | null, license: string | null): Access {
  if (!hf) return "paid";
  return license && OPEN_SOURCE_LICENSE.test(license) ? "open-source" : "open-weight";
}

const num = (s: string) => parseFloat(s);
const unit = (u: string) => (u.toUpperCase() === "T" ? 1e12 : u.toUpperCase() === "M" ? 1e6 : 1e9);

/** Parameter counts from a model name: "70B", "8x7B", "35B A3B", "1T". */
// Advertised size from the name wins; Hugging Face's raw tensor count (which includes vision
// encoders etc.) only fills the gap when the name has none.
export function parseParams(name: string): { params: number | null; activeParams: number | null } {
  const active = name.match(/\bA(\d+(?:\.\d+)?)([BM])\b/);
  const moe = name.match(/\b(\d+)\s*x\s*(\d+(?:\.\d+)?)([BMT])\b/i);
  const total = name.match(/(?:^|[\s\-_(])(\d+(?:\.\d+)?)([BMT])(?![a-z\d])/);
  const params = moe
    ? num(moe[1]) * num(moe[2]) * unit(moe[3])
    : total
      ? num(total[1]) * unit(total[2])
      : null;
  return { params, activeParams: active ? num(active[1]) * unit(active[2]) : null };
}

// ponytail: tier from naming conventions (pro/max/opus vs mini/flash/haiku) and size; a curated
// override file is the upgrade if this mislabels a family
export function guessTier(name: string, params: number | null): Tier {
  const n = name.toLowerCase();
  if (/\b(mini|nano|flash|lite|haiku|small|tiny|micro|air|instant|turbo)\b/.test(n)) return "fast";
  if (/\b(pro|max|ultra|opus|large|plus|heavy|premier|reasoner)\b/.test(n)) return "flagship";
  if (params !== null) return params < 15e9 ? "fast" : params >= 200e9 ? "flagship" : "balanced";
  return "balanced";
}

const perMillion = (s?: string) => {
  if (s === undefined || s === "") return null;
  const v = Number(s);
  return Number.isFinite(v) && v >= 0 ? Math.round(v * 1e6 * 1000) / 1000 : null;
};

/** OpenRouter catalog -> one entry per model, variants (":free", ":batch", "~alias") folded in. */
export function normalizeOpenRouter(data: OpenRouterModel[]): Model[] {
  const byId = new Map<string, Model>();
  // Base ids first, so a variant never shadows the real entry
  const sorted = [...data].sort((a, b) => Number(a.id.includes(":")) - Number(b.id.includes(":")));
  for (const m of sorted) {
    if (!m?.id || m.id.startsWith("~")) continue;
    const [baseId, variant] = m.id.split(":");
    const rawProvider = baseId.split("/")[0];
    if (SKIP_PROVIDERS.has(rawProvider)) continue;
    const priceIn = perMillion(m.pricing?.prompt);
    const priceOut = perMillion(m.pricing?.completion);
    const isFree = variant === "free" || (priceIn === 0 && priceOut === 0);
    const existing = byId.get(baseId);
    if (existing) {
      existing.free ||= isFree;
      continue;
    }
    const name = m.name.replace(/\s*\((free|batch)\)\s*$/i, "");
    const hf = m.hugging_face_id || null;
    const { params, activeParams } = parseParams(name);
    byId.set(baseId, {
      id: baseId,
      name,
      // ponytail: OpenRouter's list endpoint already cuts descriptions short; 320 chars keeps the seed small
      description: (m.description ?? "").slice(0, 320),
      provider: rawProvider === "meta-llama" ? "meta" : rawProvider,
      created: m.created,
      context: m.context_length ?? null,
      maxOutput: m.top_provider?.max_completion_tokens ?? null,
      priceIn,
      priceOut,
      free: isFree,
      input: m.architecture?.input_modalities ?? ["text"],
      output: m.architecture?.output_modalities ?? ["text"],
      reasoning: (m.supported_parameters ?? []).includes("reasoning"),
      tools: (m.supported_parameters ?? []).includes("tools"),
      structured: (m.supported_parameters ?? []).some((p) => p === "structured_outputs" || p === "response_format"),
      cutoff: m.knowledge_cutoff ?? null,
      hf,
      license: null,
      params,
      activeParams,
      downloads: null,
      likes: null,
      access: classifyAccess(hf, null),
      tier: guessTier(name, params),
    });
  }
  return [...byId.values()];
}

export interface HfInfo {
  license: string | null;
  params: number | null;
  downloads: number | null; // last 30 days
  likes: number | null;
}

/** License, parameter count and popularity from a Hugging Face /api/models/<repo> response. */
export function parseHf(json: unknown): HfInfo {
  const j = (json ?? {}) as { cardData?: { license?: unknown }; tags?: unknown; safetensors?: { total?: unknown }; downloads?: unknown; likes?: unknown };
  const tagLicense = Array.isArray(j.tags)
    ? (j.tags.find((t) => typeof t === "string" && t.startsWith("license:")) as string | undefined)?.slice(8)
    : undefined;
  const license = typeof j.cardData?.license === "string" ? j.cardData.license : (tagLicense ?? null);
  const count = (v: unknown) => (typeof v === "number" && v >= 0 ? v : null);
  const total = count(j.safetensors?.total);
  return { license, params: total || null, downloads: count(j.downloads), likes: count(j.likes) };
}

export function withHf(m: Model, info: Partial<HfInfo>): Model {
  const license = info.license ?? m.license;
  const params = m.params ?? info.params ?? null;
  return {
    ...m,
    license,
    params,
    downloads: info.downloads ?? m.downloads ?? null,
    likes: info.likes ?? m.likes ?? null,
    access: classifyAccess(m.hf, license),
    tier: guessTier(m.name, params),
  };
}

/** Live list over the seed: live fields win, the seed keeps what only it knows (Hugging Face data, benchmarks). */
export function mergeModels(seed: Model[], live: Model[]): Model[] {
  const known = new Map(seed.map((m) => [m.id, m]));
  const merged = live.map((m) => {
    const old = known.get(m.id);
    if (!old) return m;
    const hf = old.hf ? { license: old.license, params: old.params, downloads: old.downloads, likes: old.likes } : {};
    return withHf({ ...m, ...(old.bench && { bench: old.bench }), ...(old.hosts && { hosts: old.hosts }) }, hf);
  });
  return sortNewest(merged);
}

export const sortNewest = (models: Model[]) => [...models].sort((a, b) => b.created - a.created || a.name.localeCompare(b.name));
