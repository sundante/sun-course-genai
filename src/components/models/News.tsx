"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import type { Model } from "@/lib/models/normalize";

// Both APIs are keyless and allow browser requests; nothing about the visitor is sent
const TOPICS = ["LLM", "OpenAI", "Anthropic", "Claude", "Gemini", "DeepSeek", "Qwen", "Mistral", "Llama"];
const HOURS = 48;

interface Story { id: string; title: string; url: string; discuss: string; meta: string; score: number }

async function getJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function fetchStories(): Promise<Story[]> {
  const since = Math.floor(Date.now() / 1000) - HOURS * 3600;
  const pages = await Promise.all(
    TOPICS.map((q) =>
      getJson(`https://hn.algolia.com/api/v1/search?tags=story&restrictSearchableAttributes=title&typoTolerance=false&hitsPerPage=20&query=${q}&numericFilters=created_at_i>${since},points>10`),
    ),
  );
  const seen = new Map<string, Story>();
  for (const h of pages.flatMap((p) => p.hits)) {
    const discuss = `https://news.ycombinator.com/item?id=${encodeURIComponent(h.objectID)}`;
    const url = /^https?:\/\//.test(h.url ?? "") ? h.url : discuss;
    const age = Math.max(1, Math.round((Date.now() / 1000 - h.created_at_i) / 3600));
    const host = new URL(url).hostname.replace(/^www\./, "");
    seen.set(h.objectID, { id: h.objectID, title: h.title, url, discuss, meta: `${host} · ${age}h ago · ${h.num_comments ?? 0} comments`, score: h.points });
  }
  return [...seen.values()].sort((a, b) => b.score - a.score).slice(0, 20);
}

async function fetchPapers(): Promise<Story[]> {
  const list: { paper: { id: string; title: string; upvotes?: number } }[] = await getJson("https://huggingface.co/api/daily_papers?limit=30");
  return list
    .map(({ paper }) => {
      const url = `https://huggingface.co/papers/${encodeURIComponent(paper.id)}`;
      return { id: paper.id, title: paper.title, url, discuss: url, meta: `arXiv ${paper.id}`, score: paper.upvotes ?? 0 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}

function Feed({ title, note, items, unit }: { title: string; note: string; items: Story[] | "error" | null; unit: string }) {
  return (
    <section className="rounded-2xl border border-glass-card-border bg-sun-surface p-4">
      <h2 className="text-sm font-bold text-sun-dark">{title}</h2>
      <p className="text-[11px] text-sun-muted mb-2">{note}</p>
      {items === null && <p className="text-xs text-sun-muted">Loading...</p>}
      {items === "error" && <p className="text-xs text-sun-coral-text">Could not load this feed. Use Check latest to try again.</p>}
      {Array.isArray(items) && items.length === 0 && <p className="text-xs text-sun-muted">Nothing found.</p>}
      {Array.isArray(items) && (
        <ul className="divide-y divide-glass-card-border">
          {items.map((s) => (
            <li key={s.id} className="py-2">
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-sun-dark hover:underline">
                {s.title} <ExternalLink className="inline h-3 w-3 text-sun-muted" />
              </a>
              <div className="text-[11px] text-sun-muted">
                {s.score} {unit} · {s.meta}
                {s.discuss !== s.url && (
                  <> · <a href={s.discuss} target="_blank" rel="noopener noreferrer" className="underline">discussion</a></>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function News({ models, onModel, pulls }: { models: Model[]; onModel: (id: string, list: Model[]) => void; pulls: number }) {
  const [stories, setStories] = useState<Story[] | "error" | null>(null);
  const [papers, setPapers] = useState<Story[] | "error" | null>(null);
  useEffect(() => {
    fetchStories().then(setStories, () => setStories("error"));
    fetchPapers().then(setPapers, () => setPapers("error"));
  }, [pulls]);
  const latest = [...models].sort((a, b) => b.created - a.created).slice(0, 8);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
      <Feed title="Top model news" note={`Most upvoted Hacker News stories about models and labs, last ${HOURS} hours. Headlines are as submitted, not verified.`} items={stories} unit="points" />
      <div className="space-y-4">
        <section className="rounded-2xl border border-glass-card-border bg-sun-surface p-4">
          <h2 className="text-sm font-bold text-sun-dark mb-2">Newest model releases</h2>
          <ul>
            {latest.map((m) => (
              <li key={m.id}>
                <button onClick={() => onModel(m.id, latest)} className="w-full flex items-center justify-between gap-3 rounded-lg px-1.5 py-1.5 text-left text-xs hover:bg-sun-yellow-dim">
                  <span className="truncate font-semibold text-sun-dark">{m.name}</span>
                  <span className="whitespace-nowrap text-sun-muted">{new Date(m.created * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <Feed title="Research papers of the day" note="Most upvoted on Hugging Face Daily Papers" items={papers} unit="upvotes" />
      </div>
    </div>
  );
}
