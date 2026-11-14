import { useEffect, useState } from "react";
import { jobMarket, markets, type Market } from "@/mocks/markets";
import { NEARBY_RADIUS_MILES } from "@/lib/home-config";
import type { Job } from "@/mocks";
import { homeJobOrder } from "@/lib/public-jobs";

const KEY = "ja_area";

export function milesBetween(a: Market, b: Market) {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function nearestMarket(lat: number, lng: number) {
  const here = { lat, lng } as Market;
  return [...markets].sort((a, b) => milesBetween(here, a) - milesBetween(here, b))[0];
}

/** Featured jobs in or near the area; fills with nationwide ones when fewer than 3. */
export function featuredNear(list: Job[], area: Market | undefined, max: number, radius = NEARBY_RADIUS_MILES) {
  const featured = list.filter((j) => j.featured);
  if (!area) return featured.slice(0, max).map((job) => ({ job, nationwide: false }));
  const near = featured.filter((j) => { const m = jobMarket(j); return m && milesBetween(area, m) <= radius; });
  const out = near.map((job) => ({ job, nationwide: false }));
  if (out.length < 3) for (const job of featured) if (!near.includes(job) && out.length < 3) out.push({ job, nationwide: true });
  return out.slice(0, max);
}

/** Remembered area (market slug), read after hydration. */
export function useArea() {
  const [slug, setSlug] = useState<string | null>(null);
  useEffect(() => {
    try { setSlug(localStorage.getItem(KEY)); }
    catch { setSlug(null); }
  }, []);
  const set = (s: string | null) => {
    setSlug(s);
    try { if (s) localStorage.setItem(KEY, s); else localStorage.removeItem(KEY); }
    catch { /* Storage is optional; keep the area for this visit only. */ }
  };
  return [markets.find((m) => m.slug === slug), set] as const;
}

/** Database jobs in or near the area; tops up only with nationwide Featured jobs when fewer than 3. */
export function dbJobsNear<T extends { market_slug?: string | null; city?: string; state?: string; is_demo?: boolean | null; post_type: string; published_at?: string | null }>(list: T[], area: Market | undefined, max: number, radius = NEARBY_RADIUS_MILES) {
  list = [...list].sort(homeJobOrder);
  if (!area) return list.slice(0, max).map((job) => ({ job, nationwide: false }));
  const isNear = (j: T) => { const m = markets.find((x) => j.market_slug ? x.slug === j.market_slug : x.city.toLowerCase() === j.city?.toLowerCase() && x.state === j.state); return !!m && milesBetween(area, m) <= radius; };
  const near = list.filter(isNear);
  const out = near.map((job) => ({ job, nationwide: false }));
  if (out.length < 3) for (const job of list) if (job.post_type === "featured" && !isNear(job) && out.length < 3) out.push({ job, nationwide: true });
  return out.sort((a, b) => homeJobOrder(a.job, b.job)).slice(0, max);
}
