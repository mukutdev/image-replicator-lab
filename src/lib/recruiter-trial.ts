import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { categoriesForAi } from "@/lib/ai-job-writer";

/** Aron C31: "How many positions do you currently have open?" (older answers 1-30 … 200+ stay valid on the server). */
export const TRIAL_POSITIONS = ["1-5", "6-10", "11-25", "26-50", "50+"] as const;
export const TRIAL_POSITION_LABEL: Record<(typeof TRIAL_POSITIONS)[number], string> = { "1-5": "1–5", "6-10": "6–10", "11-25": "11–25", "26-50": "26–50", "50+": "Over 50" };
export const BULK_MAX_CHARS = 15_000;
export const trialSchema = z.object({ started: z.boolean(), active: z.boolean().default(false), ends_at: z.string().nullable().default(null), positions: z.string().nullable().default(null), active_posts: z.number().default(0), max_active_posts: z.number().default(50) });
export const trialQuery = (userId: string) => ({ queryKey: ["employer", "trial", userId], staleTime: 60_000, queryFn: async () => {
  const { data, error } = await supabase.rpc("my_trial");
  if (error) throw new Error(error.message);
  return trialSchema.parse(data);
} });
export async function startTrial(positions: string) {
  const value = z.enum(TRIAL_POSITIONS).parse(positions);
  const { data, error } = await supabase.rpc("start_recruiter_trial", { _positions: value });
  if (error) throw new Error(error.message);
  if (data && typeof data === "object" && "error" in data && typeof data["error"] === "string") throw new Error(data["error"]);
  const result = z.object({ ok: z.boolean(), ends_at: z.string().nullable().optional(), active: z.boolean(), already: z.boolean().optional() }).parse(data);
  if (!result.ok && !result.already) throw new Error("Your trial could not be started.");
  return result;
}
export async function submitTrial(jobId: string) {
  const { data, error } = await supabase.rpc("employer_submit_with_trial", { _job_id: z.string().uuid().parse(jobId) });
  if (error) throw new Error(error.message);
  const result = z.object({ ok: z.boolean().optional(), error: z.string().optional() }).passthrough().parse(data ?? {});
  if (result.error) throw new Error(result.error);
  if (result.ok === false) throw new Error("This job could not be submitted.");
  return data;
}
export function trialDaysLeft(endsAt: string | null, now = Date.now()) {
  return endsAt ? Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 86_400_000)) : 0;
}
export function recruiterTrialAction(isEmployer: boolean, trial: z.output<typeof trialSchema> | undefined) {
  if (!isEmployer || !trial?.started) return "start";
  return trial.active ? "continue" : "plans";
}
export const bulkJobSchema = z.object({
  title: z.string().nullable().transform(v => v ?? ""), company_name: z.string().nullable().optional().transform(v => v ?? ""), description: z.string().nullable().transform(v => v ?? ""),
  category_slug: z.string().nullable().transform(v => v ?? ""), subcategory_slug: z.string().nullable(),
  employment_type: z.enum(["full_time", "part_time", "temporary", "contract", "internship"]).nullish().transform(v => v ?? "full_time"),
  work_arrangement: z.enum(["on_site", "hybrid", "remote"]).nullish().transform(v => v ?? "on_site"),
  city: z.string().nullable().transform(v => v ?? ""), state: z.string().nullable().transform(v => v ?? ""),
  salary_min: z.number().nonnegative().nullable(), salary_max: z.number().nonnegative().nullable(),
  salary_period: z.enum(["hour", "day", "week", "month", "year"]).nullable(), notices: z.array(z.string()).nullish().transform(v => v ?? []),
});
export type BulkJob = z.output<typeof bulkJobSchema>;
export type BulkDraft = BulkJob & { key: string; id?: string | undefined; result?: string | undefined; sent?: boolean | undefined; unsaved?: boolean | undefined; check_type_arrangement?: boolean | undefined };
export async function splitJobs(text: string): Promise<BulkDraft[]> {
  const value = z.string().trim().min(1).max(BULK_MAX_CHARS).parse(text);
  const { data, error } = await supabase.functions.invoke("ai-job-split", { body: { text: value, categories: categoriesForAi() } });
  if (error) {
    const ctx = (error as { context?: unknown }).context;
    if (ctx instanceof Response) {
      const body = await ctx.clone().json().catch(() => null);
      if (typeof body?.error === "string") throw new Error(body.error);
    }
    throw new Error(error.message);
  }
  if (typeof data?.error === "string") throw new Error(data.error);
  const jobs = z.object({ jobs: z.array(z.object({ employment_type: z.unknown().optional(), work_arrangement: z.unknown().optional() }).passthrough()) }).parse(data).jobs;
  return jobs.map(raw => ({ ...bulkJobSchema.parse(raw), key: crypto.randomUUID(), check_type_arrangement: raw.employment_type == null || raw.work_arrangement == null }));
}
export function hasTrialPay(job: Pick<BulkJob, "salary_min" | "salary_max">) {
  return job.salary_min != null || job.salary_max != null;
}
/** Each job owns its result; a failed submission never blocks the next draft. */
export async function submitTrialBatch(jobs: BulkDraft[], report: (key: string, result: { sent?: boolean; result: string }) => void, submit = submitTrial) {
  for (const job of jobs) {
    if (job.sent) continue;
    if (!job.id || job.unsaved) { report(job.key, { result: "Save this job as a draft first." }); continue; }
    try { await submit(job.id); report(job.key, { sent: true, result: "✓ Sent for review" }); }
    catch (error) { report(job.key, { result: error instanceof Error ? error.message : String(error) }); }
  }
}