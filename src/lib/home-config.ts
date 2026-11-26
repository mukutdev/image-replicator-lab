/** Home page layout and location configuration. Counts come from live jobs. */
/** Featured jobs within this many miles of the chosen area count as "near". */
export const NEARBY_RADIUS_MILES = 30;
/** Popular areas shown as quick chips and in "Browse by location" (market slugs). */
export const POPULAR_AREAS: { slug: string; label: string }[] = [
  { slug: "monsey-ny", label: "Monsey" },
  { slug: "lakewood-nj", label: "Lakewood" },
  { slug: "boro-park-ny", label: "Brooklyn" },
  { slug: "passaic-nj", label: "Passaic" },
];
export const FEATURED_MAX = 6;
export const FEATURED_MAX_MOBILE = 4;

/** Role-specific hero actions; employers take priority when an account has both roles. */
export function homeAudience(roles: readonly string[]): "guest" | "seeker" | "employer" {
  if (roles.includes("employer")) return "employer";
  if (roles.includes("candidate")) return "seeker";
  return "guest";
}

/** Honest heading: "Featured" only when every card shown is a Featured post. */
export function featuredSectionTitle(featuredCount: number, shown: number, areaName?: string) {
  const base = featuredCount > 0 && featuredCount === shown ? "Featured jobs" : featuredCount > 0 ? "Featured and new jobs" : "New jobs";
  return areaName ? `${base} near ${areaName}` : base;
}
