import { findMarket, markets, type Market } from "@/mocks/markets";
import { activeCategories, type Category } from "@/config/categories";

/**
 * Areas made of several JobsAnytime markets. Each group stays inside one county/borough
 * (no mixing states): Brooklyn neighborhoods, Rockland County NY, Ocean County NJ, etc.
 * `center` is the market used for "near me" distance.
 */
export type AreaGroup = { id: string; label: string; center: string; markets: readonly string[]; whole?: string };
export const AREA_GROUPS: readonly AreaGroup[] = [
  // `whole`: the market that stands for the whole area. Its location page and /locations count cover every market in the group
  // (Aron Dec 13 #1: Brooklyn gets its own entry; general "Brooklyn" jobs are no longer filed under Boro Park).
  { id: "brooklyn", label: "Brooklyn", center: "brooklyn-ny", whole: "brooklyn-ny", markets: ["brooklyn-ny", "boro-park-ny", "flatbush-ny", "kensington-brooklyn", "marine-park-brooklyn", "seagate-brooklyn", "williamsburg-brooklyn"] },
  { id: "monsey-area", label: "Monsey area", center: "monsey-ny", markets: ["monsey-ny", "spring-valley-ny", "airmont-ny", "new-square-ny", "pomona-ny"] },
  { id: "lakewood-area", label: "Lakewood area", center: "lakewood-nj", markets: ["lakewood-nj", "jackson-nj", "toms-river-nj"] },
  { id: "passaic-area", label: "Passaic area", center: "passaic-nj", markets: ["passaic-nj", "clifton-nj"] },
  { id: "five-towns", label: "Five Towns", center: "lawrence-ny", markets: ["lawrence-ny", "cedarhurst-ny", "woodmere-ny", "inwood-ny"] },
  { id: "queens", label: "Queens", center: "kew-gardens-ny", markets: ["kew-gardens-ny", "kew-garden-hills-ny", "forest-hills-ny", "rego-park-ny", "fresh-meadows-ny", "far-rockaway-ny", "belle-harbor-ny"] },
  { id: "manhattan", label: "Manhattan", center: "manhattan-ny", markets: ["manhattan-ny", "upper-west-side-manhattan", "lower-east-side-ny"] },
];

const groupOf = new Map(AREA_GROUPS.flatMap((g) => g.markets.map((m) => [m, g] as const)));
export const marketGroup = (slug: string) => groupOf.get(slug);

/** Markets a location page / count covers: the whole group for a group's `whole` market, else just that market. */
export function marketsCovered(slug: string): string[] {
  const g = groupOf.get(slug);
  return g?.whole === slug ? [...g.markets] : [slug];
}

/** Older links listed the Brooklyn group before Brooklyn, NY existed: add the group's `whole` market back. */
export function withWholeMarkets(locs: readonly string[]): string[] {
  const set = new Set(locs);
  const out = [...locs];
  for (const g of AREA_GROUPS) {
    if (!g.whole || set.has(g.whole)) continue;
    const rest = g.markets.filter((m) => m !== g.whole);
    if (rest.length === set.size && rest.every((m) => set.has(m))) out.push(g.whole);
  }
  return out;
}

/**
 * Job page "Jobs in …" link (Aron Dec 13 #1): always names the job's own place.
 * Same town as its market -> "Jobs in <market>" (Brooklyn opens all of Brooklyn); a group name ("Five Towns") -> that group;
 * otherwise "Jobs near <job's place>" opening the nearby area. No market -> no link.
 */
export type AreaLinkTarget = { label: string } & ({ kind: "location"; slug: string } | { kind: "jobs"; loc: string });
export function jobAreaLink(job: { city?: string | null; state?: string | null; market_slug?: string | null }, placeName: string): AreaLinkTarget | null {
  const market = job.market_slug ? markets.find((m) => m.slug === job.market_slug) : undefined;
  if (!market) return null;
  const city = (job.city ?? "").split(",")[0]!.trim().toLowerCase();
  const open = (g: AreaGroup | undefined, label: string): AreaLinkTarget =>
    g?.whole ? { label, kind: "location", slug: g.whole } : g ? { label, kind: "jobs", loc: groupSearch(g).loc } : { label, kind: "location", slug: market.slug };
  if (market.city.toLowerCase() === city) return { label: `Jobs in ${market.name}`, kind: "location", slug: market.slug };
  const named = AREA_GROUPS.find((g) => g.label.toLowerCase() === city);
  if (named) return open(named, `Jobs in ${named.label}`);
  return open(groupOf.get(market.slug), `Jobs near ${placeName}`);
}

/** /jobs search for a group: every market in loc (comma list, no empty items). */
export const groupSearch = (g: AreaGroup) => ({ loc: g.markets.filter(Boolean).join(",") });

/** Walkthrough Dec 3: what the "Where?" box searches. A group name ("Brooklyn", "Queens", "Five Towns", "Monsey area")
 *  means every neighborhood in it; anything else is one market (city, address or ZIP). Returns the /jobs `loc` value. */
export function searchLocFor(text: string): string | undefined {
  const t = text.toLowerCase().replace(/[,.]/g, " ").replace(/\b(ny|new york|nj|new jersey|usa)\b/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return undefined;
  const g = AREA_GROUPS.find((x) => x.label.toLowerCase() === t);
  return g ? groupSearch(g).loc : findMarket(text)?.slug;
}

/** Aron Dec 13 #4: the place typed in the homepage "Where?" box, for the "New jobs near …" list. A group name
 *  ("Brooklyn", "Monsey area") uses its center market with the group's label; otherwise one market (city or ZIP). */
export function areaForText(text: string): { market: Market; label: string } | undefined {
  const t = text.toLowerCase().replace(/[,.]/g, " ").replace(/\b(ny|new york|nj|new jersey|usa)\b/g, " ").replace(/\s+/g, " ").trim();
  if (t.length < 2) return undefined;
  const g = AREA_GROUPS.find((x) => x.label.toLowerCase() === t);
  const m = g ? markets.find((x) => x.slug === g.center) : findMarket(text);
  return m ? { market: m, label: g ? g.label : m.name } : undefined;
}

/** The group whose markets are exactly the chosen locations (order-free), if any. */
export function groupForLocations(locs: readonly string[]): AreaGroup | undefined {
  const set = new Set(locs.filter(Boolean));
  if (set.size < 2) return undefined;
  return AREA_GROUPS.find((g) => g.markets.length === set.size && g.markets.every((m) => set.has(m)));
}

export type PopularArea = { key: string; label: string; count: number; center: string; group?: AreaGroup };

/** Popular areas from live counts: groups (summed) plus ungrouped markets; only non-zero, most jobs first. */
export function popularAreas(counts: Readonly<Record<string, number>>, max = 8): PopularArea[] {
  const out: PopularArea[] = AREA_GROUPS.map((g) => ({ key: g.id, label: g.label, center: g.center, group: g, count: g.markets.reduce((n, m) => n + (counts[m] ?? 0), 0) }));
  for (const m of markets) if (!groupOf.has(m.slug)) out.push({ key: m.slug, label: m.name, center: m.slug, count: counts[m.slug] ?? 0 });
  return out.filter((a) => a.count > 0).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)).slice(0, max);
}

/** Popular categories from live counts: only non-zero, most jobs first. */
/**
 * Home "Popular" chips (Aron Dec 7): the job types with the most live jobs right now, from the same
 * counts the jobs page uses, so every chip opens real jobs. A subcategory slug used under two
 * categories is skipped (its count can't be split reliably).
 */
export function popularSubcategories(counts: Readonly<Record<string, number>>, max = 6, list: readonly Category[] = activeCategories()) {
  const seen = new Map<string, number>();
  for (const c of list) for (const s of c.subcategories ?? []) seen.set(s.slug, (seen.get(s.slug) ?? 0) + 1);
  return list.flatMap((c) => (c.subcategories ?? []).map((s) => ({ category: c.slug, sub: s.slug, name: s.name, count: counts[s.slug] ?? 0, order: c.sortOrder })))
    .filter((x) => x.count > 0 && seen.get(x.sub) === 1)
    .sort((a, b) => b.count - a.count || a.order - b.order || a.name.localeCompare(b.name))
    .slice(0, max)
    .map(({ category, sub, name, count }) => ({ category, sub, name, count }));
}

export function popularCategoriesByCount(counts: Readonly<Record<string, number>>, max = 12, list: readonly Category[] = activeCategories()) {
  return list.map((c) => ({ c, count: counts[c.slug] ?? 0 })).filter((x) => x.count > 0).sort((a, b) => b.count - a.count || a.c.sortOrder - b.c.sortOrder).slice(0, max);
}
