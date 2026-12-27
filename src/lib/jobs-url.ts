import { emptyFilters, type JobFilters } from "@/lib/job-filters";
import { withWholeMarkets } from "@/lib/area-groups";

/** /jobs URL state, e.g. /jobs?q=bookkeeper&loc=boro-park-ny&mode=remote.
 *  `market` is the alias used by the daily email's "See all matching jobs" button. */
export interface JobsSearch {
  q?: string | undefined; alert?: boolean | undefined; category?: string | undefined; sub?: string | undefined;
  type?: string | undefined; mode?: string | undefined; loc?: string | undefined; market?: string | undefined;
  miles?: number | undefined; exp?: string | undefined; posted?: string | undefined; page?: number | undefined;
  /** Aron #37: the sort lives in the URL (Back/links keep it; Clear filters drops it). Default "featured" is left out. */
  sort?: "newest" | "pay" | undefined;
}

/** Comma list without empty items or repeats ("" and ",boro-park-ny" never reach the URL). */
export function cleanList(items: readonly (string | null | undefined)[]): string[] {
  return [...new Set(items.map((v) => (v ?? "").trim()).filter(Boolean))];
}
export const parseList = (v?: string) => cleanList((v ?? "").split(","));
const joined = (items: readonly string[]) => cleanList(items).join(",") || undefined;

export function filtersFromSearch(s: JobsSearch): JobFilters {
  return {
    ...emptyFilters, category: s.category ?? "", subs: parseList(s.sub), jobTypes: parseList(s.type), workModes: parseList(s.mode),
    locations: withWholeMarkets(parseList(s.loc ?? s.market)), distance: s.miles ?? 0, experience: s.exp ?? "any", posted: s.posted ?? "any",
  };
}

/** Drop undefined, empty and default values so the URL only carries real choices. */
export function cleanSearch(s: JobsSearch): JobsSearch {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(s)) {
    if (v === undefined || v === null || v === "" || v === false) continue;
    if (typeof v === "string" && !v.trim()) continue;
    out[k] = typeof v === "string" ? v.trim() : v;
  }
  return out as JobsSearch;
}

/** New filters merged into the current URL: q and every unrelated param are kept; page resets. */
export function mergeFilters(prev: JobsSearch, f: JobFilters): JobsSearch {
  return cleanSearch({
    ...prev,
    category: f.category || undefined, sub: joined(f.subs), type: joined(f.jobTypes), mode: joined(f.workModes),
    loc: joined(f.locations), market: undefined, miles: f.locations.length && f.distance ? f.distance : undefined,
    exp: f.experience !== "any" ? f.experience : undefined, posted: f.posted !== "any" ? f.posted : undefined,
    page: undefined,
  });
}

/** True when any keyword or filter narrows the list (then global facet counts would not match). */
export function hasActiveSearch(q: string | undefined, f: JobFilters) {
  return !!q?.trim() || !!f.category || f.subs.length > 0 || f.locations.length > 0 || f.jobTypes.length > 0 ||
    f.workModes.length > 0 || f.posted !== "any" || f.experience !== "any";
}

/** Home "Popular" chips: "Remote" is the Remote work-arrangement filter, not a keyword. */
export function popularSearch(term: string): JobsSearch {
  return term.trim().toLowerCase() === "remote" ? { mode: "remote" } : { q: term };
}
