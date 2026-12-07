import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/db/errors";

/** Admin → Analytics: validated admin_site_analytics RPC (admins only; private, never persisted). */
const n = z.number().nonnegative();
export const siteAnalyticsSchema = z.object({
  days: n, visitors: n, new_visitors: n, visits: n, page_views: n, today_visitors: n, online_now: n,
  daily: z.array(z.object({ date: z.string(), visitors: n, page_views: n })),
  top_pages: z.array(z.object({ path: z.string(), views: n, visitors: n })),
  sources: z.array(z.object({ source: z.string(), visits: n })),
  devices: z.record(n), who: z.record(n),
  signups: n, applications: n, jobs_posted: n,
  started_at: z.string().nullable(),
});
export type SiteAnalytics = z.infer<typeof siteAnalyticsSchema>;

export const ANALYTICS_RANGES = [7, 30, 90] as const;

export async function siteAnalytics(days: number) {
  return siteAnalyticsSchema.parse(unwrap(await supabase.rpc("admin_site_analytics", { _days: days })));
}
export const siteAnalyticsQuery = (userId: string | null | undefined, days: number) => queryOptions({
  queryKey: ["admin", "site-analytics", userId, days], queryFn: () => siteAnalytics(days), staleTime: 60_000, refetchInterval: 60_000,
});

/** Friendly page names for the "Top pages" list. */
export function pageLabel(path: string): string {
  if (path === "/") return "Homepage";
  if (path === "/jobs") return "Find jobs";
  if (path.startsWith("/jobs/category/")) return `Category: ${path.slice(15).replace(/-/g, " ")}`;
  if (path.startsWith("/jobs/")) return `Job: ${path.slice(6).replace(/-[0-9a-f]{6,}$/i, "").replace(/-/g, " ")}`;
  const named: Record<string, string> = { "/post-a-job": "Post a job", "/resume": "Resume builder", "/employers": "For employers", "/recruiters": "For recruiters", "/login": "Sign in", "/signup": "Sign up", "/whatsapp": "WhatsApp" };
  return named[path] ?? path;
}

/** Visit sources: utm tags and referring sites shown in plain words. */
export function sourceLabel(source: string): string {
  const s = source.toLowerCase();
  if (s === "direct") return "Direct (typed or bookmarked)";
  if (s.includes("whatsapp") || s === "wa.me") return "WhatsApp";
  if (s.includes("google")) return "Google";
  if (s.includes("facebook") || s === "fb" || s === "l.facebook.com") return "Facebook";
  if (s.includes("instagram")) return "Instagram";
  if (s.includes("bing")) return "Bing";
  if (s.includes("torahanytime")) return "TorahAnytime";
  if (s.includes("mail") || s === "email" || s === "newsletter") return "Email";
  return source;
}

export const share = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
