// node --test scripts/models-normalize.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyAccess, parseParams, guessTier, normalizeOpenRouter, parseHf, mergeModels, epochKey, modelKeys,
} from "../src/lib/models/normalize.ts";

test("access: no weights = paywalled, OSI license = open source, custom license = open weight", () => {
  assert.equal(classifyAccess(null, null), "paid");
  assert.equal(classifyAccess("Qwen/Qwen4", "apache-2.0"), "open-source");
  assert.equal(classifyAccess("x/y", "MIT"), "open-source");
  assert.equal(classifyAccess("meta-llama/Llama-4", "llama4"), "open-weight");
  assert.equal(classifyAccess("x/y", null), "open-weight");
});

test("parameter counts from names", () => {
  assert.deepEqual(parseParams("Qwen: Qwen4 35B A3B"), { params: 35e9, activeParams: 3e9 });
  assert.deepEqual(parseParams("Mixtral 8x7B Instruct"), { params: 56e9, activeParams: null });
  assert.deepEqual(parseParams("Kimi K3 1T"), { params: 1e12, activeParams: null });
  assert.deepEqual(parseParams("GPT-6.2 Sol"), { params: null, activeParams: null });
  assert.equal(parseParams("Llama 3.1 405B").params, 405e9);
});

test("tier heuristic", () => {
  assert.equal(guessTier("Claude Opus 5", null), "flagship");
  assert.equal(guessTier("Gemini 4 Flash", null), "fast");
  assert.equal(guessTier("Some Model", 8e9), "fast");
  assert.equal(guessTier("Some Model", 70e9), "balanced");
});

test("normalize folds :free / :batch variants and ~aliases, drops router ids", () => {
  const raw = [
    { id: "acme/m1:free", name: "Acme: M1 (free)", created: 5, pricing: { prompt: "0", completion: "0" } },
    { id: "acme/m1", name: "Acme: M1", created: 5, hugging_face_id: "acme/M1", pricing: { prompt: "0.000001", completion: "0.000002" }, supported_parameters: ["reasoning"] },
    { id: "acme/m1:batch", name: "Acme: M1 (batch)", created: 5 },
    { id: "~acme/m-latest", name: "Acme latest", created: 9 },
    { id: "openrouter/auto", name: "Auto", created: 9 },
    { id: "meta-llama/llama-9", name: "Llama 9 70B", created: 7 },
  ];
  const out = normalizeOpenRouter(raw);
  assert.deepEqual(out.map((m) => m.id).sort(), ["acme/m1", "meta-llama/llama-9"]);
  const m1 = out.find((m) => m.id === "acme/m1");
  assert.equal(m1.free, true);
  assert.equal(m1.priceIn, 1);
  assert.equal(m1.priceOut, 2);
  assert.equal(m1.reasoning, true);
  assert.equal(m1.access, "open-weight");
  assert.equal(out.find((m) => m.id === "meta-llama/llama-9").provider, "meta");
});

test("free-only model is priced 0 and marked free", () => {
  const [m] = normalizeOpenRouter([{ id: "x/only:free", name: "X: Only (free)", created: 1, pricing: { prompt: "0", completion: "0" } }]);
  assert.equal(m.id, "x/only");
  assert.equal(m.name, "X: Only");
  assert.equal(m.free, true);
  assert.equal(m.priceIn, 0);
});

test("hugging face parse + merge keeps seed license, sorts newest first", () => {
  assert.deepEqual(parseHf({ cardData: { license: "apache-2.0" }, safetensors: { total: 7e9 }, downloads: 120, likes: 4 }), { license: "apache-2.0", params: 7e9, downloads: 120, likes: 4 });
  assert.deepEqual(parseHf({ tags: ["license:mit"] }), { license: "mit", params: null, downloads: null, likes: null });
  const live = normalizeOpenRouter([
    { id: "a/old", name: "Old", created: 1, hugging_face_id: "a/Old" },
    { id: "b/new", name: "New", created: 2 },
  ]);
  const seed = [{ ...live[0], license: "apache-2.0", params: 9e9, downloads: 50, bench: { coding: 61.2 } }];
  const merged = mergeModels(seed, live);
  assert.deepEqual(merged.map((m) => m.id), ["b/new", "a/old"]);
  assert.equal(merged[1].access, "open-source");
  assert.equal(merged[1].params, 9e9);
  assert.equal(merged[1].downloads, 50);
  assert.deepEqual(merged[1].bench, { coding: 61.2 });
});

test("epoch names match OpenRouter ids and names", () => {
  assert.equal(epochKey("claude-opus-4-7_max"), modelKeys({ id: "anthropic/claude-opus-4.7", name: "Anthropic: Claude Opus 4.7" })[0]);
  assert.equal(epochKey("claude-sonnet-4-5-20250929"), modelKeys({ id: "anthropic/claude-sonnet-4.5", name: "x" })[0]);
  assert.equal(epochKey("Ergo"), modelKeys({ id: "amazon/ergo-1.0", name: "Ergo" })[1]);
  assert.equal(epochKey("glm-5.4_max"), "glm54");
});

import {
  defaultFavourites, rankLabs, addLab, removeLabs, isFavourite, labSections, parseFavourites, countFavourites,
} from "../src/lib/models/favourites.ts";

const fm = (provider, access, created = 1) => ({ provider, access, created });
const FM = [
  fm("a", "paid", 5), fm("a", "paid", 6), fm("b", "paid", 9), fm("c", "paid", 1), fm("c", "paid", 2),
  fm("d", "open-weight"), fm("a", "open-source"),
];

test("favourites: top labs per section, most models first, newest breaks ties", () => {
  assert.deepEqual(rankLabs(FM, "paid"), ["a", "c", "b"]);
  assert.deepEqual(defaultFavourites(FM, 2), { paid: ["a", "c"], "open-weight": ["d"], "open-source": ["a"] });
});

test("favourites: add, remove one, remove a lab everywhere, re-add", () => {
  let f = defaultFavourites(FM, 2);
  f = removeLabs(f, ["paid:a"]);
  assert.deepEqual(f.paid, ["c"]);
  assert.ok(isFavourite(f, "a")); // still in open source
  f = removeLabs(f, ["a"]);
  assert.ok(!isFavourite(f, "a"));
  f = addLab(f, "a", labSections(FM, "a"));
  assert.deepEqual(f.paid, ["c", "a"]);
  assert.deepEqual(f["open-source"], ["a"]);
  assert.deepEqual(addLab(f, "a", ["paid"]).paid, ["c", "a"]); // no duplicates
  assert.equal(countFavourites(f), 4);
});

test("favourites: stored values are validated", () => {
  assert.equal(parseFavourites(null), null);
  assert.equal(parseFavourites({ paid: [] }), null);
  assert.deepEqual(parseFavourites({ paid: ["x", "x", 3], "open-weight": [], "open-source": [] }), { paid: ["x"], "open-weight": [], "open-source": [] });
});

import { detectNeeds, findModels, namedLabs } from "../src/lib/models/match.ts";

const NOW = 1_800_000_000;
const mm = (id, o = {}) => ({
  id, name: `Lab: ${id}`, description: "", provider: id.split("/")[0], created: NOW - 86400, context: 128000,
  priceIn: 1, priceOut: 4, free: false, input: ["text"], output: ["text"], reasoning: false, hf: null,
  license: null, downloads: null, tier: "balanced", ...o,
});
const MM = [
  mm("openai/gpt-x", { name: "OpenAI: GPT X", input: ["text", "image"], bench: { coding: 60 } }),
  mm("qwen/qwen-coder", { name: "Qwen: Qwen Coder", hf: "Qwen/Coder", license: "apache-2.0", description: "agentic coding model", bench: { coding: 40 } }),
  mm("qwen/qwen-flash", { name: "Qwen: Qwen Flash", hf: "Qwen/Flash", priceIn: 0.02, priceOut: 0.1, tier: "fast" }),
  mm("google/imagen", { name: "Google: Imagen", output: ["image"] }),
];
const ids = (q, o) => findModels(q, MM, { now: NOW, ...o }).map((r) => r.model.id);

test("find: needs from plain words", () => {
  assert.deepEqual(detectNeeds("read totals from scanned invoices cheaply"), ["vision", "cheap"]);
  assert.deepEqual(detectNeeds("generate a logo for my startup"), ["imagegen"]);
  assert.deepEqual(detectNeeds("self-host a coding agent"), ["open", "coding", "agents"]);
  assert.deepEqual(detectNeeds("free-form notes"), []);
});

test("find: hard needs filter, skills rank, image models only when asked", () => {
  assert.deepEqual(ids("understand screenshots"), ["openai/gpt-x"]);
  assert.deepEqual(ids("draw a poster"), ["google/imagen"]);
  assert.deepEqual(ids("debug my python").slice(0, 2), ["openai/gpt-x", "qwen/qwen-coder"]);
  assert.deepEqual(ids("run it on our own servers, write code"), ["qwen/qwen-coder", "qwen/qwen-flash"]);
  assert.equal(ids("cheap and fast replies")[0], "qwen/qwen-flash");
  // a dropped guess no longer filters
  assert.equal(ids("understand screenshots", { needs: [] }).length, 0);
});

test("find: naming a lab keeps to that lab; fuzzy names match", () => {
  assert.deepEqual(namedLabs("qwen for coding", MM), ["qwen"]);
  assert.deepEqual(ids("qwen coder"), ["qwen/qwen-coder", "qwen/qwen-flash"]);
  assert.equal(ids("gpt")[0], "openai/gpt-x");
  assert.deepEqual(ids("zzzz"), []);
});

import { NO_FILTERS, filterFn, countFilters } from "../src/lib/models/match.ts";
import { parseEndpoints } from "../src/lib/models/normalize.ts";

test("find filters: access, platform, agent kit, one GPU, price", () => {
  const F = [
    mm("openai/a", { tools: true, hosts: ["azure", "openai"], priceIn: 2 }),
    mm("anthropic/b", { tools: true, structured: true, hosts: ["amazon-bedrock", "anthropic"] }),
    mm("qwen/c", { hf: "Qwen/c", access: "open-source", params: 8e9, tools: false, hosts: ["groq"], priceIn: 0.05 }),
    mm("meta/d", { hf: "meta/d", access: "open-weight", params: 70e9, tools: true, hosts: ["amazon-bedrock", "groq"] }),
  ];
  const pick = (f) => F.filter(filterFn({ ...NO_FILTERS, ...f }, NOW)).map((m) => m.id);
  assert.deepEqual(pick({ access: "open-source" }), ["qwen/c"]);
  assert.deepEqual(pick({ host: "amazon-bedrock" }), ["anthropic/b", "meta/d"]);
  assert.deepEqual(pick({ kit: "any" }), ["openai/a", "anthropic/b", "meta/d"]);
  assert.deepEqual(pick({ kit: "anthropic" }), ["anthropic/b"]);
  assert.deepEqual(pick({ local: true }), ["qwen/c"]);
  assert.deepEqual(pick({ maxPrice: 0.5 }), ["qwen/c"]);
  assert.equal(countFilters({ ...NO_FILTERS, host: "groq", tools: true }), 2);
  // filters alone give a shortlist; with no filters and no ask there is none
  assert.deepEqual(findModels("", F, { now: NOW, filters: { ...NO_FILTERS, host: "groq" } }).map((r) => r.model.id).sort(), ["meta/d", "qwen/c"]);
  assert.deepEqual(findModels("", F, { now: NOW, filters: NO_FILTERS }), []);
});

test("hosts from OpenRouter endpoints, deduped; live refresh keeps them", () => {
  assert.deepEqual(parseEndpoints({ data: { endpoints: [{ tag: "google-vertex/global" }, { tag: "azure" }, { tag: "anthropic/fast" }, { tag: "anthropic" }] } }),
    ["anthropic", "azure", "google-vertex"]);
  assert.deepEqual(parseEndpoints(null), []);
  const seed = [{ ...mm("x/y"), hosts: ["groq"] }];
  assert.deepEqual(mergeModels(seed, [mm("x/y")])[0].hosts, ["groq"]);
});
