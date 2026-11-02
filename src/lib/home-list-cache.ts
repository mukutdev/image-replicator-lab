import type { PublicJob } from "@/lib/db/jobs";
export function homeBrowseSeed(unfiltered: boolean, home: { data?: PublicJob[] | undefined; dataUpdatedAt: number } | undefined, counts: { data?: { total: number } | undefined; dataUpdatedAt: number } | undefined, size: number, now = Date.now()) {
  if (!unfiltered || !home?.data || !counts?.data || now - home.dataUpdatedAt >= 60_000 || now - counts.dataUpdatedAt >= 300_000 || home.data.length < Math.min(size, counts.data.total)) return {};
  return { initialData: { rows: home.data.slice(0, size), total: counts.data.total }, initialDataUpdatedAt: home.dataUpdatedAt };
}