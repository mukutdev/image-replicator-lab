import type { JobStatus } from "@/lib/db/types";
export const JOB_TABS = ["Live", "In review", "Drafts", "Needs changes", "Closed"] as const;
export type JobTab = (typeof JOB_TABS)[number];
export const TAB_STATUSES: Record<JobTab, JobStatus[]> = { Live: ["active", "paused"], "In review": ["pending_approval"], Drafts: ["draft"], "Needs changes": ["rejected"], Closed: ["closed", "expired"] };
export type ProgressJob = { status: string; post_type: string; paid_at: string | null; expires_at?: string | null; rejection_reason?: string | null; slug?: string | undefined; id?: string | undefined };
export function progressForJob(job: ProgressJob) {
  const steps = job.post_type === "free" ? ["Draft", "In review", "Live"] : ["Draft", "Paid", "In review", "Live"];
  const exceptional = ["rejected", "paused", "closed", "expired"].includes(job.status);
  const state = job.status === "rejected" ? "Needs changes" : job.status.charAt(0).toUpperCase() + job.status.slice(1);
  const current = job.status === "active" ? steps.length - 1 : job.status === "pending_approval" ? steps.indexOf("In review") : job.paid_at && job.post_type !== "free" ? steps.indexOf("Paid") : 0;
  return { steps, current, exceptional, state };
}