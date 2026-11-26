import type { JobStatus } from "@/lib/db/types";

export type EmployerJobState = "live" | "paused" | "in_review" | "draft" | "closed";

/** One employer-facing lifecycle. Rejected and expired jobs belong with Closed. */
export function employerJobState(job: { status: JobStatus | string; expired?: boolean; expires_at?: string | null | undefined }, now = Date.now()): EmployerJobState {
  if (job.status === "draft") return "draft";
  if (job.status === "pending_approval") return "in_review";
  if (job.status === "paused") return "paused";
  const expired = job.expired === true || (job.expires_at != null && new Date(job.expires_at).getTime() <= now);
  return job.status === "active" && !expired ? "live" : "closed";
}

export const EMPLOYER_JOB_STATE_LABEL: Record<EmployerJobState, string> = {
  live: "Live",
  paused: "Paused",
  in_review: "In review",
  draft: "Draft",
  closed: "Closed",
};

export function employerJobLabel(job: Parameters<typeof employerJobState>[0], now?: number) {
  return EMPLOYER_JOB_STATE_LABEL[employerJobState(job, now)];
}

/** Seekers see a paused job as temporarily on hold; only final states say closed. */
export function seekerJobStatusLabel(status: string | null | undefined): "On hold" | "Job closed" | null {
  if (status === "paused") return "On hold";
  return status === "closed" || status === "expired" || status === "rejected" ? "Job closed" : null;
}

export function seekerJobClosed(status: string | null | undefined) {
  return seekerJobStatusLabel(status) === "Job closed";
}
