import type { Access, Model } from "./normalize";

// Favourite labs, kept per access section. No React, no storage: pure helpers, unit-tested in
// scripts/models-normalize.test.mjs. The tracker persists the result in localStorage.

export const SECTIONS: Access[] = ["paid", "open-weight", "open-source"];
export type Favourites = Record<Access, string[]>;

export const emptyFavourites = (): Favourites => ({ paid: [], "open-weight": [], "open-source": [] });

/** Labs that publish in a section, most models first (ties: newest release, then name) */
export function rankLabs(models: Model[], section: Access): string[] {
  const stats = new Map<string, { count: number; newest: number }>();
  for (const m of models) {
    if (m.access !== section) continue;
    const s = stats.get(m.provider) ?? { count: 0, newest: 0 };
    s.count++;
    s.newest = Math.max(s.newest, m.created);
    stats.set(m.provider, s);
  }
  return [...stats]
    .sort(([ak, a], [bk, b]) => b.count - a.count || b.newest - a.newest || ak.localeCompare(bk))
    .map(([k]) => k);
}

/** The starting set: the top `n` labs of every section */
export function defaultFavourites(models: Model[], n = 5): Favourites {
  const out = emptyFavourites();
  for (const s of SECTIONS) out[s] = rankLabs(models, s).slice(0, n);
  return out;
}

/** Sections a lab publishes in */
export function labSections(models: Model[], lab: string): Access[] {
  return SECTIONS.filter((s) => models.some((m) => m.provider === lab && m.access === s));
}

export const isFavourite = (f: Favourites, lab: string) => SECTIONS.some((s) => f[s].includes(lab));

/** Add a lab to the given sections (no duplicates; order kept, new ones last) */
export function addLab(f: Favourites, lab: string, sections: Access[]): Favourites {
  const out = { ...f };
  for (const s of sections) if (!out[s].includes(lab)) out[s] = [...out[s], lab];
  return out;
}

/** Remove picks given as "section:lab" keys; a bare "lab" removes it everywhere */
export function removeLabs(f: Favourites, picks: string[]): Favourites {
  const out = { ...f };
  for (const s of SECTIONS) {
    out[s] = out[s].filter((lab) => !picks.includes(`${s}:${lab}`) && !picks.includes(lab));
  }
  return out;
}

export const countFavourites = (f: Favourites) => SECTIONS.reduce((n, s) => n + f[s].length, 0);

/** Stored value from an older or hand-edited copy: keep only well-formed string lists */
export function parseFavourites(raw: unknown): Favourites | null {
  if (!raw || typeof raw !== "object") return null;
  const out = emptyFavourites();
  for (const s of SECTIONS) {
    const list = (raw as Record<string, unknown>)[s];
    if (!Array.isArray(list)) return null;
    out[s] = [...new Set(list.filter((x): x is string => typeof x === "string"))];
  }
  return out;
}
