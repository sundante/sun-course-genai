#!/usr/bin/env node
// Refreshes src/data/models-seed.json, the snapshot the Model Tracker (/models) renders before
// (or without) its live check: the OpenRouter catalog, license / size / downloads from Hugging Face
// for every open-weight model, and benchmark scores from Epoch AI (CC BY 4.0).
// Run before a deploy: npm run build:models   (needs `unzip`, present on macOS and Ubuntu)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  BENCHMARKS, EPOCH_URL, OPENROUTER_URL, endpointsUrl, epochKey, hfUrl, modelKeys, normalizeOpenRouter, parseEndpoints, parseHf, withHf, sortNewest,
} from "../src/lib/models/normalize.ts";

const OUT = path.join(process.cwd(), "src/data/models-seed.json");

const res = await fetch(OPENROUTER_URL);
if (!res.ok) throw new Error(`OpenRouter ${res.status}`);
let models = normalizeOpenRouter((await res.json()).data);

// Hugging Face, 8 at a time; a failed lookup keeps the name-based estimate
const open = models.filter((m) => m.hf);
const info = new Map();
for (let i = 0; i < open.length; i += 8) {
  await Promise.all(open.slice(i, i + 8).map(async (m) => {
    try {
      const r = await fetch(hfUrl(m.hf));
      if (r.ok) info.set(m.id, parseHf(await r.json()));
    } catch { /* keep estimate */ }
  }));
}
models = models.map((m) => (info.has(m.id) ? withHf(m, info.get(m.id)) : m));

// Where each model is served (Bedrock, Vertex, Azure, Groq...), 8 at a time; a failed lookup leaves it unknown
for (let i = 0; i < models.length; i += 8) {
  await Promise.all(models.slice(i, i + 8).map(async (m) => {
    try {
      const r = await fetch(endpointsUrl(m.id));
      if (r.ok) m.hosts = parseEndpoints(await r.json());
    } catch { /* unknown */ }
  }));
}

// Quote-aware CSV -> array of row objects
function parseCsv(text) {
  const rows = [[]];
  let cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { rows.at(-1).push(cell); cell = ""; }
    else if (c === "\n") { rows.at(-1).push(cell.replace(/\r$/, "")); cell = ""; rows.push([]); }
    else cell += c;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

// Epoch AI benchmarks: best score per model across effort settings, as a percent
const zip = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "epoch-")), "benchmarks.zip");
const zres = await fetch(EPOCH_URL);
if (!zres.ok) throw new Error(`Epoch AI ${zres.status}`);
fs.writeFileSync(zip, Buffer.from(await zres.arrayBuffer()));
let scored = 0;
for (const b of BENCHMARKS) {
  const best = new Map();
  for (const row of parseCsv(execFileSync("unzip", ["-p", zip, b.file], { encoding: "utf-8", maxBuffer: 64e6 }))) {
    const v = parseFloat(row[b.col]);
    if (!Number.isFinite(v)) continue;
    const key = epochKey(row["Model version"]);
    best.set(key, Math.max(best.get(key) ?? 0, Math.round(v * 1000) / 10));
  }
  models = models.map((m) => {
    const hit = modelKeys(m).find((k) => best.has(k));
    if (hit === undefined) return m;
    scored++;
    return { ...m, bench: { ...m.bench, [b.key]: best.get(hit) } };
  });
}
models = sortNewest(models);

// Leaderboards for the Benchmarks tab, grouped by what they test: top 10 per benchmark
// [category, name, what it checks, file, score column, multiplier, unit]
const CATALOG = [
  ["Coding", "SWE-bench Verified", "Fixing real GitHub issues so the project's tests pass", "swe_bench_verified", "Best score (across scorers)", 100, "%"],
  ["Coding", "Terminal-Bench", "Completing tasks in a command-line terminal", "terminalbench_external", "Accuracy mean", 100, "%"],
  ["Coding", "Aider polyglot", "Editing code to solve exercises in several programming languages", "aider_polyglot_external", "Percent correct", 1, "%"],
  ["Coding", "SciCode", "Writing code for scientific research problems", "scicode_external", "Score", 100, "%"],
  ["Coding", "WebDev Arena", "Building web apps, ranked by people voting between two answers", "webdev_arena_external", "Arena Score", 1, "rating"],
  ["Agents & tool use", "APEX-Agents", "Multi-step professional work using tools", "apex_agents_external", "Pass@1 score", 100, "%"],
  ["Agents & tool use", "OSWorld 2", "Operating a computer desktop to finish tasks", "osworld_2_external", "Binary accuracy", 100, "%"],
  ["Agents & tool use", "METR Time Horizons", "Length of task (in human minutes) the model completes half the time", "metr_time_horizons_external", "Time horizon", 1, "min"],
  ["Agents & tool use", "GDPval", "Real work deliverables judged against professionals (wins and ties)", "gdpval_external", "Win + tie rate (%)", 100, "%"],
  ["Reasoning", "Humanity's Last Exam", "Very hard expert questions across many subjects", "hle_external", "Accuracy", 100, "%"],
  ["Reasoning", "GPQA Diamond", "Graduate-level science questions", "gpqa_diamond", "Best score (across scorers)", 100, "%"],
  ["Reasoning", "ARC-AGI-2", "Working out new visual patterns from a few examples", "arc_agi_2_external", "Score", 100, "%"],
  ["Reasoning", "SimpleBench", "Everyday common-sense and trick questions", "simplebench_external", "Score (AVG@5)", 100, "%"],
  ["Math", "FrontierMath (Tiers 1-3)", "Unpublished, research-level mathematics problems", "frontiermath_tiers_1_3_v2", "Best score (across scorers)", 100, "%"],
  ["Math", "OTIS Mock AIME", "Competition mathematics", "otis_mock_aime_2024_2025", "Best score (across scorers)", 100, "%"],
  ["Knowledge & facts", "SimpleQA Verified", "Short factual questions, answered without making things up", "simpleqa_verified", "Best score (across scorers)", 100, "%"],
  ["Multimodal", "Blueprint-Bench 2", "Spatial reasoning: turning photos into floor plans", "blueprint_bench_2_external", "Score", 100, "%"],
  ["Multimodal", "Video-MME", "Answering questions about videos", "video_mme_external", "Overall (no subtitles)", 100, "%"],
  ["Multimodal", "GeoBench", "Guessing where a photo was taken (country accuracy)", "geobench_external", "ACW Country %", 100, "%"],
  ["Long context", "Fiction.LiveBench", "Following a story roughly 120K tokens long", "fictionlivebench_external", "120k token score", 100, "%"],
  ["Security", "Cybench", "Solving capture-the-flag security challenges without hints", "cybench_external", "Unguided % Solved", 100, "%"],
];
const catalog = CATALOG.map(([category, name, what, file, col, mult, unit]) => {
  const rows = parseCsv(execFileSync("unzip", ["-p", zip, `${file}.csv`], { encoding: "utf-8", maxBuffer: 64e6 }));
  if (!(col in rows[0])) throw new Error(`${file}.csv has no column "${col}"`);
  const best = new Map();
  for (const row of rows) {
    const v = parseFloat(row[col]);
    const version = row["Model version"] || row.Name;
    if (!Number.isFinite(v) || !version) continue;
    const key = epochKey(version);
    const score = Math.round(v * mult * 10) / 10;
    if (score <= (best.get(key)?.score ?? -Infinity)) continue;
    const hit = models.find((m) => modelKeys(m).includes(key));
    const label = hit ? hit.name.replace(/^[^:]+:\s*/, "") : row.Name || version.replace(/_[a-z0-9]+$/i, "");
    best.set(key, { label, org: row.Organization ?? "", score, id: hit?.id });
  }
  return { category, name, what, unit, tested: best.size, top: [...best.values()].sort((a, b) => b.score - a.score).slice(0, 10) };
});
fs.writeFileSync(path.join(process.cwd(), "src/data/benchmarks.json"), JSON.stringify({ generatedAt: new Date().toISOString(), catalog }) + "\n");
console.log(`${catalog.length} benchmark leaderboards -> src/data/benchmarks.json`);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), models }) + "\n");
console.log(`${models.length} models (${open.length} open, ${info.size} enriched from Hugging Face, ${models.filter((m) => m.bench).length} with benchmarks, ${scored} scores) -> ${path.relative(process.cwd(), OUT)}`);
