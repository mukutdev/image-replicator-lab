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
export function jobExpiry(job: Pick<EmployerJobRow, "expired" | "status" | "expires_at">, now = Date.now()) {
  if (job.expired || job.status === "expired") return { text: "Expired", urgent: true };
  if (!job.expires_at) return { text: "", urgent: false };
  const date = new Date(job.expires_at);
  const days = Math.ceil((date.getTime() - now) / 86_400_000);
  if (days <= 0) return { text: "Expired", urgent: true };
  return { text: `Expires ${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })} (${days} day${days === 1 ? "" : "s"} left)`, urgent: days <= 5 };
}
export function jobPageNumbers(page: number, pages: number) {
  return Array.from(new Set([1, ...Array.from({ length: 3 }, (_, i) => page + i - 1).filter(n => n > 1 && n < pages), pages])).sort((a, b) => a - b);
}
