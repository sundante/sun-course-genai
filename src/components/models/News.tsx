"use client";

import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Rocket, MessageSquare, PenLine, FlaskConical, Flame } from "lucide-react";
import type { Model } from "@/lib/models/normalize";
import { MenuHeading, MenuItem, MobileMenu } from "./Menu";

// Every source is keyless and allows browser requests; nothing about the visitor is sent.
// (Reddit, TechCrunch and the labs' own blogs block browser requests, so they can't be read from a static site.)
const HN_TOPICS = ["LLM", "OpenAI", "Anthropic", "Claude", "Gemini", "DeepSeek", "Qwen", "Mistral", "Llama"];
const HOURS = 48;

export type SourceKey = "releases" | "hn" | "simon" | "papers" | "trending";
type Fetched = Exclude<SourceKey, "releases">;
export const SOURCES: { key: SourceKey; label: string; sub: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "releases", label: "Model releases", sub: "Newest in the hub's catalog", icon: Rocket },
  { key: "hn", label: "Hacker News", sub: `Most upvoted, last ${HOURS} hours`, icon: MessageSquare },
  { key: "simon", label: "Simon Willison", sub: "LLM news and hands-on notes", icon: PenLine },
  { key: "papers", label: "Hugging Face Papers", sub: "Research papers of the day", icon: FlaskConical },
  { key: "trending", label: "Trending on Hugging Face", sub: "Open models people are trying", icon: Flame },
];
export const SOURCE_KEYS = SOURCES.map((s) => s.key);

// Topic filters match headline text; "all" shows everything
export const TOPICS: [string, string, RegExp | null][] = [
  ["all", "All topics", null],
  ["openai", "OpenAI", /openai|\bgpt|chatgpt|codex|\bsora\b/i],
  ["anthropic", "Anthropic", /anthropic|claude/i],
  ["google", "Google", /google|gemini|gemma|deepmind/i],
  ["meta", "Meta", /\bmeta\b|llama/i],
  ["deepseek", "DeepSeek", /deepseek/i],
  ["qwen", "Qwen", /qwen|alibaba/i],
  ["mistral", "Mistral", /mistral|mixtral|devstral|codestral/i],
  ["open", "Open models", /open[- ]?(source|weights?)|hugging ?face|local|ollama|llama\.cpp|gguf|apache|mit\b/i],
  ["agents", "Agents & tools", /agent|\bmcp\b|tool/i],
  ["coding", "Coding", /\bcod(e|er|ing)\b|programm|developer|copilot|cursor|\bide\b/i],
  ["research", "Research", /paper|arxiv|benchmark|dataset|training|reasoning|\bRL\b/i],
];

interface Story {
  id: string;
  title: string;
  url: string;
  discuss?: string;
  meta: string;
  score?: string; // "123 points"
  text: string; // what topic filters match
  modelId?: string; // opens the hub's model details
}
type Feed = Story[] | "error" | null;
export type Feeds = Record<Fetched, Feed>;

async function getJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}
const ago = (ms: number) => {
  const h = Math.max(1, Math.round((Date.now() - ms) / 3.6e6));
  return h < 48 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

async function fetchHn(): Promise<Story[]> {
  const since = Math.floor(Date.now() / 1000) - HOURS * 3600;
  const pages = await Promise.all(
    HN_TOPICS.map((q) =>
      getJson(`https://hn.algolia.com/api/v1/search?tags=story&restrictSearchableAttributes=title&typoTolerance=false&hitsPerPage=20&query=${q}&numericFilters=created_at_i>${since},points>10`),
    ),
  );
  const seen = new Map<string, Story & { points: number }>();
  for (const h of pages.flatMap((p) => p.hits)) {
    const discuss = `https://news.ycombinator.com/item?id=${encodeURIComponent(h.objectID)}`;
    const url = /^https?:\/\//.test(h.url ?? "") ? h.url : discuss;
    const host = new URL(url).hostname.replace(/^www\./, "");
    seen.set(h.objectID, {
      id: h.objectID, title: h.title, url, discuss, points: h.points, score: `${h.points} points`, text: h.title,
      meta: `${host} · ${ago(h.created_at_i * 1000)} · ${h.num_comments ?? 0} comments`,
    });
  }
  return [...seen.values()].sort((a, b) => b.points - a.points).slice(0, 30);
}

async function fetchSimon(): Promise<Story[]> {
  const res = await fetch("https://simonwillison.net/atom/everything/");
  if (!res.ok) throw new Error(String(res.status));
  const xml = new DOMParser().parseFromString(await res.text(), "application/xml");
  return [...xml.querySelectorAll("entry")].slice(0, 30).map((e) => {
    const title = e.querySelector("title")?.textContent ?? "";
    const url = e.querySelector("link[rel=alternate]")?.getAttribute("href") ?? e.querySelector("link")?.getAttribute("href") ?? "";
    const published = Date.parse(e.querySelector("published")?.textContent ?? "");
    const tags = [...e.querySelectorAll("category")].map((c) => c.getAttribute("term")).join(" ");
    return { id: url, title, url, meta: `simonwillison.net · ${Number.isNaN(published) ? "" : ago(published)}`, text: `${title} ${tags}` };
  });
}

async function fetchPapers(): Promise<Story[]> {
  const list: { paper: { id: string; title: string; upvotes?: number } }[] = await getJson("https://huggingface.co/api/daily_papers?limit=30");
  return list
    .sort((a, b) => (b.paper.upvotes ?? 0) - (a.paper.upvotes ?? 0))
    .map(({ paper }) => {
      const url = `https://huggingface.co/papers/${encodeURIComponent(paper.id)}`;
      return { id: paper.id, title: paper.title, url, meta: `arXiv ${paper.id}`, score: `${paper.upvotes ?? 0} upvotes`, text: paper.title };
    });
}

async function fetchTrending(): Promise<Story[]> {
  const list: { id: string; likes?: number; downloads?: number; pipeline_tag?: string; tags?: string[] }[] = await getJson(
    "https://huggingface.co/api/models?sort=trendingScore&limit=30",
  );
  return list.map((m) => ({
    id: m.id,
    title: m.id,
    url: `https://huggingface.co/${m.id}`,
    meta: [m.pipeline_tag?.replace(/-/g, " "), `${(m.downloads ?? 0).toLocaleString("en-GB")} downloads`].filter(Boolean).join(" · "),
    score: `${(m.likes ?? 0).toLocaleString("en-GB")} likes`,
    text: `${m.id} ${(m.tags ?? []).join(" ")} open weights`,
  }));
}

const FETCHERS: Record<Fetched, () => Promise<Story[]>> = { hn: fetchHn, simon: fetchSimon, papers: fetchPapers, trending: fetchTrending };

/** Pulls every feed on mount and on each "Check latest"; the page and the menu share the result. */
export function useNewsFeeds(pulls: number): Feeds {
  const [feeds, setFeeds] = useState<Feeds>({ hn: null, simon: null, papers: null, trending: null });
  useEffect(() => {
    for (const [k, get] of Object.entries(FETCHERS) as [Fetched, () => Promise<Story[]>][]) {
      get().then(
        (items) => setFeeds((f) => ({ ...f, [k]: items })),
        () => setFeeds((f) => ({ ...f, [k]: "error" })),
      );
    }
  }, [pulls]);
  return feeds;
}

/** All sources as stories, the hub's own releases included; trending models already in the hub get a details link */
function useStories(feeds: Feeds, models: Model[]): Record<SourceKey, Feed> {
  return useMemo(() => {
    const byHf = new Map(models.filter((m) => m.hf).map((m) => [m.hf!.toLowerCase(), m.id]));
    const releases: Story[] = [...models].sort((a, b) => b.created - a.created).slice(0, 30).map((m) => ({
      id: m.id,
      title: m.name,
      url: `https://openrouter.ai/${m.id}`,
      meta: `${new Date(m.created * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })} · ${m.input.join(", ")} in`,
      text: `${m.name} ${m.provider} ${m.hf ? "open weights" : ""} ${m.description}`,
      modelId: m.id,
    }));
    const trending = Array.isArray(feeds.trending)
      ? feeds.trending.map((s) => ({ ...s, modelId: byHf.get(s.id.toLowerCase()) }))
      : feeds.trending;
    return { releases, ...feeds, trending };
  }, [feeds, models]);
}

const topicTest = (topic: string) => TOPICS.find(([k]) => k === topic)?.[2] ?? null;
const filtered = (feed: Feed, re: RegExp | null) => (Array.isArray(feed) && re ? feed.filter((s) => re.test(s.text)) : feed);

interface MenuProps {
  feeds: Feeds;
  models: Model[];
  sources: SourceKey[];
  onToggleSource: (k: SourceKey) => void;
  topic: string;
  setTopic: (t: string) => void;
}

/** Sources to show (on / off) and one topic filter across them */
export function NewsMenu({ feeds, models, sources, onToggleSource, topic, setTopic }: MenuProps) {
  const stories = useStories(feeds, models);
  const re = topicTest(topic);
  const onStories = sources.flatMap((k) => (Array.isArray(stories[k]) ? (stories[k] as Story[]) : []));
  return (
    <nav aria-label="News sources and topics" className="space-y-0.5">
      <MenuHeading>Sources</MenuHeading>
      {SOURCES.map((s) => {
        const f = filtered(stories[s.key], re);
        return (
          <MenuItem
            key={s.key}
            label={s.label}
            sub={f === "error" ? "Could not load" : s.sub}
            icon={s.icon}
            count={Array.isArray(f) ? f.length : f === null ? "…" : undefined}
            pressed={sources.includes(s.key)}
            onClick={() => onToggleSource(s.key)}
          />
        );
      })}
      <MenuHeading>Topics</MenuHeading>
      {TOPICS.map(([k, label, test]) => (
        <MenuItem
          key={k}
          label={label}
          count={test ? onStories.filter((s) => test.test(s.text)).length : onStories.length}
          active={topic === k}
          onClick={() => setTopic(k)}
        />
      ))}
    </nav>
  );
}

const SHOW = 10;

function FeedCard({ title, sub, feed, onModel }: { title: string; sub: string; feed: Feed; onModel: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const items = Array.isArray(feed) ? (all ? feed : feed.slice(0, SHOW)) : [];
  return (
    <section className="rounded-2xl border border-glass-card-border bg-sun-surface p-4">
      <h2 className="text-sm font-bold text-sun-dark">{title}</h2>
      <p className="text-[11px] text-sun-muted mb-2">{sub}</p>
      {feed === null && <p className="text-xs text-sun-muted">Loading...</p>}
      {feed === "error" && <p className="text-xs text-sun-coral-text">Could not load this feed. Use Check latest to try again.</p>}
      {Array.isArray(feed) && feed.length === 0 && <p className="text-xs text-sun-muted">Nothing on this topic right now.</p>}
      <ul className="divide-y divide-glass-card-border">
        {items.map((s) => (
          <li key={s.id} className="py-2">
            {s.modelId && !s.url.includes("huggingface.co") ? (
              <button onClick={() => onModel(s.modelId!)} className="text-left text-sm font-semibold text-sun-dark hover:underline">{s.title}</button>
            ) : (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-sun-dark hover:underline break-words">
                {s.title} <ExternalLink className="inline h-3 w-3 text-sun-muted" />
              </a>
            )}
            <div className="text-[11px] text-sun-muted">
              {s.score && <>{s.score} · </>}
              {s.meta}
              {s.discuss && s.discuss !== s.url && (
                <> · <a href={s.discuss} target="_blank" rel="noopener noreferrer" className="underline">discussion</a></>
              )}
              {s.modelId && s.url.includes("huggingface.co") && (
                <> · <button onClick={() => onModel(s.modelId!)} className="underline">in the hub</button></>
              )}
            </div>
          </li>
        ))}
      </ul>
      {Array.isArray(feed) && feed.length > SHOW && (
        <button onClick={() => setAll((v) => !v)} className="mt-1 text-xs font-semibold text-sun-dark hover:text-sun-amber">
          {all ? "Show fewer" : `Show all ${feed.length}`}
        </button>
      )}
    </section>
  );
}

export function News({ feeds, models, sources, topic, menu, onModel }: {
  feeds: Feeds;
  models: Model[];
  sources: SourceKey[];
  topic: string;
  /** the sources / topics menu, shown folded above the feeds on phones */
  menu: React.ReactNode;
  onModel: (id: string, list: Model[]) => void;
}) {
  const stories = useStories(feeds, models);
  const re = topicTest(topic);
  const label = TOPICS.find(([k]) => k === topic)?.[1];
  const open = (id: string) => onModel(id, models.filter((m) => m.id === id));
  return (
    <div>
      <MobileMenu title="Sources & topics">{menu}</MobileMenu>
      <p className="text-xs text-sun-muted mb-3">
        {re ? <>Showing <b className="text-sun-dark">{label}</b> across your sources. </> : null}
        Headlines are as published by each source, not verified by us.
      </p>
      {sources.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-glass-card-border p-10 text-center text-sm text-sun-dark">Pick at least one source from the menu.</div>
      ) : (
        <div className="gap-4 xl:columns-2 [&>*]:mb-4 [&>*]:break-inside-avoid">
          {SOURCES.filter((s) => sources.includes(s.key)).map((s) => (
            <FeedCard key={`${s.key}-${topic}`} title={s.label} sub={s.sub} feed={filtered(stories[s.key], re)} onModel={open} />
          ))}
        </div>
      )}
    </div>
  );
}
