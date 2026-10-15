import { useEffect, useState } from "react";
import { jobMarket, markets, type Market } from "@/mocks/markets";
import { NEARBY_RADIUS_MILES } from "@/lib/home-config";
import type { Job } from "@/mocks";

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
  if (out.length < 3) for (const job of featured) if (!near.includes(job) && out.length < Math.max(3, out.length)) out.push({ job, nationwide: true });
  return out.slice(0, max);
}

/** Remembered area (market slug), read after hydration. */
export function useArea() {
  const [slug, setSlug] = useState<string | null>(null);
  useEffect(() => { setSlug(localStorage.getItem(KEY)); }, []);
  const set = (s: string | null) => {
    setSlug(s);
    if (s) localStorage.setItem(KEY, s); else localStorage.removeItem(KEY);
  };
  return [markets.find((m) => m.slug === slug), set] as const;
}
