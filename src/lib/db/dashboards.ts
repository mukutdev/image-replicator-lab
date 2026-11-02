import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "./errors";
import { getJobById, getPublicJobBySlug } from "./jobs";
import { PAGE_SIZE } from "./types";
import { TAB_STATUSES, type JobTab } from "@/lib/job-progress";

const text = z.string().nullable().optional();
const count = z.number().nonnegative();
const status = z.enum(["applied", "reviewed", "interview", "hired", "not_a_fit"]);
const jobStatus = z.enum(["draft", "pending_approval", "active", "paused", "closed", "expired", "rejected"]);
const companyName = z.union([z.string(), z.object({ name: z.string() })]).transform((v) => typeof v === "string" ? v : v.name);
export const seekerDashboardSchema = z.object({
  name: text, email: text,
  counts: z.object({ applications: count, interviews: count, hired: count, saved: count, alerts: count }),
  profile: z.object({ headline: text, city: text, state: text, market_slug: text, preferred_categories: z.array(z.string()), has_resume: z.boolean(), phone: text, complete_pct: z.number().min(0).max(100) }),
  recent_applications: z.array(z.object({ id: z.string(), job_id: z.string(), job_title: z.string(), job_slug: z.string(), company: companyName, status, applied_at: z.string(), updated_at: z.string() })),
  recommended_jobs: z.array(z.object({ id: z.string(), title: z.string(), slug: z.string(), company: companyName, city: z.string(), state: z.string(), post_type: z.string(), published_at: text })),
});
export const employerDashboardSchema = z.object({
  name: text,
  companies: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  counts: z.object({ live: count, in_review: count, drafts: count, needs_changes: count, paused: count, closed: count, applicants: count, applicants_new: count, interviews: count, free_post_open: z.union([count, z.boolean()]) }),
  jobs: z.array(z.object({ id: z.string(), title: z.string(), slug: z.string(), status: jobStatus, post_type: z.string(), paid: z.boolean(), expires_at: text, rejection_reason: text, created_at: z.string(), applicants: count, applicants_new: count })),
  recent_applicants: z.array(z.object({ application_id: text, id: text, candidate_name: text, name: text, job_title: text, status, applied_at: text, created_at: text }).passthrough()),
  paid_total_cents: count,
});
export type SeekerDashboard = z.infer<typeof seekerDashboardSchema>;
export type EmployerDashboard = z.infer<typeof employerDashboardSchema>;
export async function getSeekerDashboard() { return seekerDashboardSchema.parse(unwrap(await supabase.rpc("seeker_dashboard"))); }
export async function getEmployerDashboard() { return employerDashboardSchema.parse(unwrap(await supabase.rpc("employer_dashboard"))); }
export const seekerDashboardQuery = (userId: string) => queryOptions({ queryKey: ["candidate", "dashboard", userId], queryFn: getSeekerDashboard });
export const employerDashboardQuery = (userId: string) => queryOptions({ queryKey: ["employer", "dashboard", userId], queryFn: getEmployerDashboard });

/** Resolve recommended summaries through the live, non-sample read path. */
export async function recommendedJobs(dashboard: SeekerDashboard) {
  const jobs = await Promise.all(dashboard.recommended_jobs.map((j) => getPublicJobBySlug(j.slug)));
  return jobs.filter((j): j is NonNullable<typeof j> => !!j && !j.is_demo && !j.company?.is_demo);
}
export function employerTabCounts(d: EmployerDashboard): Record<JobTab, number> {
  return { Live: d.counts.live + d.counts.paused, "In review": d.counts.in_review, Drafts: d.counts.drafts, "Needs changes": d.counts.needs_changes, Closed: d.counts.closed };
}
export function employerJobPage(d: EmployerDashboard, page: number, tab: JobTab, companyId: string) {
  const companyJobs = d.jobs.filter((j) => !d.companies.length || d.companies.some((c) => c.id === companyId));
  const filtered = companyJobs.filter((j) => TAB_STATUSES[tab].includes(j.status));
  return { summaries: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: employerTabCounts(d)[tab] };
}
export async function employerJobsForPage(d: EmployerDashboard, page: number, tab: JobTab, companyId: string) {
  const { summaries, total } = employerJobPage(d, page, tab, companyId);
  const details = await Promise.all(summaries.map(async (summary) => {
    const job = await getJobById(summary.id);
    return job && !job.is_demo ? { ...job, applications: [{ count: summary.applicants }] } : null;
  }));
  return { rows: details.filter((j): j is NonNullable<typeof j> => !!j), total };
}