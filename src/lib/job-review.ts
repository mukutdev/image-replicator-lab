import { z } from "zod";
export const REJECTION_REASONS = ["Missing pay details", "Missing location", "Unclear job description", "Not allowed content", "Duplicate post"];
export const rejectionReasonSchema = z.string().trim().min(1, "Please give a reason.").max(500, "Keep the reason within 500 characters.");
export function canResubmitJob(job: { status: string; post_type: string; paid_at: string | null }): boolean {
  return job.status === "rejected" && (job.post_type === "free" || !!job.paid_at);
}