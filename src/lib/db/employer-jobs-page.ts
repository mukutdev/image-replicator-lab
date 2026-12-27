import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "./errors";
import { employerJobState } from "@/lib/job-status";

export const MANAGE_TABS = ["live", "paused", "in_review", "drafts", "closed"] as const;
export const MANAGE_SORTS = ["newest", "applicants", "expiring"] as const;
export type ManageTab = typeof MANAGE_TABS[number];
export type ManageSort = typeof MANAGE_SORTS[number];
type BackendTab = "paused" | "live" | "in_review" | "drafts" | "needs_changes" | "closed";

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

async function backendTabAll(tab: BackendTab, params: ReturnType<typeof jobPageParams>) {
  const jobs: EmployerJobRow[] = [];
  let offset = 0;
  let total = Infinity;
  while (offset < total && offset < 500) {
    const page = employerJobsPageSchema.parse(unwrap(await supabase.rpc("employer_jobs_page", {
      _tab: tab, _q: params.q, _sort: params.sort, _limit: 50, _offset: offset,
    })));
    jobs.push(...page.jobs);
    total = page.total;
    offset += 50;
    if (!page.jobs.length) break;
  }
  return jobs;
}

/** Filter after the legacy RPC read: its Live tab also contains Paused, and Needs changes is now Closed. */
async function manageTabAll(params: ReturnType<typeof jobPageParams>) {
  const sources: BackendTab[] = params.tab === "closed" ? ["live", "needs_changes", "closed"] : [params.tab];
  const batches = await Promise.all(sources.map(source => backendTabAll(source, params)));
  const unique = new Map(batches.flat().map(job => [job.id, job]));
  const rows = [...unique.values()].filter(job => employerJobState(job) === (params.tab === "drafts" ? "draft" : params.tab));
  return sortManageJobs(rows, params.sort);
}

export function sortManageJobs(rows: EmployerJobRow[], sort: ManageSort) {
  return [...rows].sort((a, b) => {
    if (sort === "applicants") return b.applicants - a.applicants || Date.parse(b.created_at) - Date.parse(a.created_at);
    if (sort === "expiring") return (a.expires_at ? Date.parse(a.expires_at) : Number.MAX_SAFE_INTEGER) - (b.expires_at ? Date.parse(b.expires_at) : Number.MAX_SAFE_INTEGER);
    return Date.parse(b.created_at) - Date.parse(a.created_at);
  });
}

export async function getEmployerJobsPage(params: ReturnType<typeof jobPageParams>) {
  const p = jobPageParams(params);
  const all = await manageTabAll(p);
  const offset = (p.page - 1) * 20;
  return { total: all.length, limit: 20, offset, jobs: all.slice(offset, offset + 20) };
}
export const employerJobsPageQuery = (userId: string, params: ReturnType<typeof jobPageParams>) => queryOptions({
  queryKey: ["employer", "jobs", "page", userId, params], queryFn: () => getEmployerJobsPage(params),
});
/** Every row of a tab (capped at 500 per legacy source), for the agency client filter. */
export async function getEmployerJobsTabAll(params: ReturnType<typeof jobPageParams>) {
  return manageTabAll(jobPageParams(params));
}
/** When each of the employer's own jobs was last changed — used to show "Closed on …" for closed jobs. */
export async function getJobClosedDates(ids: string[]) {
  if (!ids.length) return {} as Record<string, string>;
  const rows = unwrap(await supabase.from("jobs").select("id, updated_at").in("id", ids)) as Array<{ id: string; updated_at: string }>;
  return Object.fromEntries(rows.map(r => [r.id, r.updated_at])) as Record<string, string>;
}
/** Dec 26 (Aron #2): where each job's applications are emailed (job's own address, else the account email). */
export const jobApplicationEmailsQuery = (userId: string, ids: string[]) => queryOptions({
  queryKey: ["employer", "jobs", "application-emails", userId, ids], enabled: ids.length > 0, staleTime: 60_000,
  queryFn: async () => {
    const { data, error } = await (supabase.rpc as unknown as (n: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)("employer_job_application_emails", { _job_ids: ids });
    if (error) throw new Error(error.message);
    return (data && typeof data === "object" ? data : {}) as Record<string, string | null>;
  },
});
/** Aron #43: people who opened each job page (site page views), kept after the job closes. Admin visits are left out. */
export const jobViewsQuery = (userId: string, ids: string[]) => queryOptions({
  queryKey: ["employer", "jobs", "views", userId, ids], enabled: ids.length > 0, staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await (supabase.rpc as unknown as (n: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)("employer_job_views", { _job_ids: ids });
    if (error) throw new Error(error.message);
    return (data && typeof data === "object" ? data : {}) as Record<string, number>;
  },
});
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
  if (job.status === "closed" || job.status === "rejected") return { text: closedOn(job.closed_at ?? job.expires_at, now), urgent: false };
  if (!job.expires_at) return { text: "", urgent: false };
  const date = new Date(job.expires_at);
  const days = Math.ceil((date.getTime() - now) / 86_400_000);
  if (days <= 0) return { text: "Closed", urgent: false };
  return { text: `Expires ${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })} (${days} day${days === 1 ? "" : "s"} left)`, urgent: days <= 5 };
}
export function jobPageNumbers(page: number, pages: number) {
  return Array.from(new Set([1, ...Array.from({ length: 3 }, (_, i) => page + i - 1).filter(n => n > 1 && n < pages), pages])).sort((a, b) => a - b);
}
