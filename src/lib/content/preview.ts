import fs from "fs";
import path from "path";
import yaml from "js-yaml";
import type { NavModule } from "@/types/content";
import { conceptPages, leafPages } from "./navSections";

// Home page "sneak peek" per module, read from the content itself so it cannot drift:
// outcomes from the INDEX objectives fence, one-line summaries from each note's opening.

const CONTENT_DIR = path.join(process.cwd(), "src/content");

export interface ModulePreview {
  time?: string;
  outcomes: string[];
  topics: { title: string; href: string; summary: string }[];
  labs: { title: string; href: string }[];
}

function read(filePath: string | undefined): string {
  if (!filePath) return "";
  const full = path.join(CONTENT_DIR, filePath);
  return fs.existsSync(full) ? fs.readFileSync(full, "utf-8") : "";
}

const plain = (md: string) =>
  md.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\*\*|`/g, "").replace(/(^|\s)\*([^*]+)\*/g, "$1$2").trim();

/** First prose paragraph before any fence: the note's one-line definition */
function summaryOf(source: string): string {
  const intro = source.split("```")[0];
  const line = intro.split("\n").find((l) => /^[A-Za-z0-9*`["(]/.test(l.trim()));
  return plain(line?.trim() ?? "");
}

export function getModulePreview(mod: NavModule): ModulePreview {
  const fence = read(mod.items[0]?.filePath).match(/```objectives\n([\s\S]*?)\n```/);
  const objectives = (fence ? yaml.load(fence[1]) : {}) as { time?: string; outcomes?: string[] };
  return {
    time: objectives.time,
    outcomes: (objectives.outcomes ?? []).map(plain),
    topics: conceptPages(mod.items).map((p) => ({ title: p.title, href: p.href, summary: summaryOf(read(p.filePath)) })),
    labs: mod.items
      .filter((item) => item.title === "Code Labs")
      .flatMap((item) => leafPages(item.children ?? []))
      .map((p) => ({ title: p.title, href: p.href })),
  };
}
