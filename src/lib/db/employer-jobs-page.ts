import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "./errors";

export const MANAGE_TABS = ["live", "in_review", "drafts", "needs_changes", "closed"] as const;
export const MANAGE_SORTS = ["newest", "applicants", "expiring"] as const;
export type ManageTab = typeof MANAGE_TABS[number];
export type ManageSort = typeof MANAGE_SORTS[number];
export function jobPageParams(s: { tab?: unknown; page?: unknown; q?: unknown; sort?: unknown; highlight?: unknown }) {
  return {
    tab: MANAGE_TABS.includes(s.tab as ManageTab) ? s.tab as ManageTab : s.highlight ? "in_review" as const : "live" as const,
    page: Math.max(1, Math.floor(Number(s.page) || 1)),
    q: typeof s.q === "string" ? s.q : "",
    sort: MANAGE_SORTS.includes(s.sort as ManageSort) ? s.sort as ManageSort : "newest" as const,
  };
}
const count = z.number().int().nonnegative();
export const employerJobRowSchema = z.object({
  id: z.string(), title: z.string(), slug: z.string(),
  status: z.enum(["active", "paused", "pending_approval", "draft", "rejected", "closed", "expired"]),
  post_type: z.string(), paid: z.boolean(), city: z.string().nullable(), state: z.string().nullable(),
  employment_type: z.string(), work_arrangement: z.string(), experience_level: z.string().nullable(),
  created_at: z.string(), published_at: z.string().nullable(), expires_at: z.string().nullable(), expired: z.boolean(),
  rejection_reason: z.string().nullable(), applicants: count, applicants_new: count, waiting: count,
  interview_mode: z.enum(["off", "written", "ai"]), interviews_done: count,
});
export const employerJobsPageSchema = z.object({ total: count, limit: count, offset: count, jobs: z.array(employerJobRowSchema) });
export type EmployerJobRow = z.infer<typeof employerJobRowSchema>;
export async function getEmployerJobsPage(params: ReturnType<typeof jobPageParams>) {
  const p = jobPageParams(params);
  return employerJobsPageSchema.parse(unwrap(await supabase.rpc("employer_jobs_page", {
    _tab: p.tab, _q: p.q, _sort: p.sort, _limit: 20, _offset: (p.page - 1) * 20,
  })));
}
export const employerJobsPageQuery = (userId: string, params: ReturnType<typeof jobPageParams>) => queryOptions({
  queryKey: ["employer", "jobs", "page", userId, params], queryFn: () => getEmployerJobsPage(params),
});
/** Every row of a tab (capped at 500), for the agency client filter which runs client-side. */
export async function getEmployerJobsTabAll(params: ReturnType<typeof jobPageParams>) {
  const p = jobPageParams(params);
  const jobs: EmployerJobRow[] = [];
  let offset = 0;
  let total = Infinity;
  while (offset < total && offset < 500) {
    const page = employerJobsPageSchema.parse(unwrap(await supabase.rpc("employer_jobs_page", {
      _tab: p.tab, _q: p.q, _sort: p.sort, _limit: 50, _offset: offset,
    })));
    jobs.push(...page.jobs);
    total = page.total;
    offset += 50;
    if (!page.jobs.length) break;
  }
  return jobs;
}
/** When each of the employer's own jobs was last changed — used to show "Closed on …" for closed jobs. */
export async function getJobClosedDates(ids: string[]) {
  if (!ids.length) return {} as Record<string, string>;
  const rows = unwrap(await supabase.from("jobs").select("id, updated_at").in("id", ids)) as Array<{ id: string; updated_at: string }>;
  return Object.fromEntries(rows.map(r => [r.id, r.updated_at])) as Record<string, string>;
}
export const jobClosedDatesQuery = (userId: string, ids: string[]) => queryOptions({
  queryKey: ["employer", "jobs", "closed-dates", userId, ids], queryFn: () => getJobClosedDates(ids), enabled: ids.length > 0,
});
function closedOn(date: string | null | undefined, now: number) {
  if (!date) return "";
  const date_ = new Date(date);
  if (Number.isNaN(date_.getTime())) return "";
  const format: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  if (date_.getFullYear() !== new Date(now).getFullYear()) format.year = "numeric";
  return `Closed on ${date_.toLocaleDateString("en-US", format)}`;
}
export function jobExpiry(job: Pick<EmployerJobRow, "expired" | "status" | "expires_at"> & { closed_at?: string | null }, now = Date.now()) {
  if (job.expired || job.status === "expired") return { text: closedOn(job.expires_at ?? job.closed_at, now), urgent: false };
  if (job.status === "closed") return { text: closedOn(job.closed_at ?? job.expires_at, now), urgent: false };
  if (!job.expires_at) return { text: "", urgent: false };
  const date = new Date(job.expires_at);
  const days = Math.ceil((date.getTime() - now) / 86_400_000);
  if (days <= 0) return { text: "Expired", urgent: true };
  return { text: `Expires ${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })} (${days} day${days === 1 ? "" : "s"} left)`, urgent: days <= 5 };
}
export function jobPageNumbers(page: number, pages: number) {
  return Array.from(new Set([1, ...Array.from({ length: 3 }, (_, i) => page + i - 1).filter(n => n > 1 && n < pages), pages])).sort((a, b) => a - b);
}
