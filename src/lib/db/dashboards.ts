import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "./errors";
import { listCompanyJobs, JOB_CARD_COLS } from "./jobs";
import { type JobTab } from "@/lib/job-progress";

const text = z.string().nullable().optional();
const count = z.number().nonnegative();
const status = z.enum(["applied", "reviewed", "interview", "hired", "not_a_fit"]);
const jobStatus = z.enum(["draft", "pending_approval", "active", "paused", "closed", "expired", "rejected"]);
const companyName = z.union([z.string(), z.object({ name: z.string() }), z.null()]).transform((v) => typeof v === "string" ? v : v?.name ?? "Employer");
export const seekerDashboardSchema = z.object({
  name: text, email: text,
  counts: z.object({ applications: count, interviews: count, hired: count, saved: count, alerts: count }),
  profile: z.object({ headline: text, city: text, state: text, market_slug: text, preferred_categories: z.array(z.string()), has_resume: z.boolean(), visible_to_employers: z.boolean().optional(), phone: text, complete_pct: z.number().min(0).max(100) }),
  recent_applications: z.array(z.object({ id: z.string(), job_id: z.string(), job_title: z.string(), job_slug: z.string(), company: companyName, status, applied_at: z.string(), updated_at: z.string() })),
  recommended_jobs: z.array(z.object({ id: z.string(), title: z.string(), slug: z.string(), company: companyName, city: z.string(), state: z.string(), post_type: z.string(), published_at: text, tier: z.enum(["strong", "good", "potential"]).nullable().optional(), reasons: z.array(z.string()).optional().default([]) })),
});
export const employerDashboardSchema = z.object({
  name: text,
  companies: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  counts: z.object({ live: count, in_review: count, drafts: count, needs_changes: count, paused: count, closed: count, applicants: count, applicants_new: count, applicants_week: count.nullable().optional().transform((v) => v ?? null), interviews: count, free_post_open: z.union([count, z.boolean()]) }),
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
  if (!dashboard.recommended_jobs.length) return [];
  return unwrap(await supabase.from("jobs").select(JOB_CARD_COLS).in("id", dashboard.recommended_jobs.map(j => j.id)).eq("status", "active").eq("is_demo", false)) ?? [];
}
export function employerTabCounts(d: EmployerDashboard): Record<JobTab, number> {
  return { Live: d.counts.live + d.counts.paused, "In review": d.counts.in_review, Drafts: d.counts.drafts, "Needs changes": d.counts.needs_changes, Closed: d.counts.closed };
}
export async function employerJobsForPage(d: EmployerDashboard, page: number, tab: JobTab, companyId: string) {
  // RPC includes only the newest 50 jobs. Preserve DB filtering/pagination beyond that cap.
  const total = Object.values(employerTabCounts(d)).reduce((sum, n) => sum + n, 0);
  const result = await listCompanyJobs(companyId, page, tab, total > d.jobs.length);
  return { ...result, rows: result.rows.filter((j) => !j.is_demo), total: d.companies.length <= 1 ? employerTabCounts(d)[tab] : result.total };
}