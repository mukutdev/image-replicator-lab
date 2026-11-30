import { APPLICATION_STATUS_LABEL } from "@/lib/employer-jobs";
import type { ApplicationStatus } from "@/lib/db/types";
import type { ChecklistItem } from "@/lib/get-started";

export type ApplicationFilter = "all" | "active" | "closed";
export const hasDecision = (status: ApplicationStatus) => status === "hired" || status === "not_a_fit";
export function applicationStep(status: ApplicationStatus) {
  return { applied: 0, reviewed: 1, interview: 2, hired: 3, not_a_fit: 3 }[status];
}
export function profileProgress(items: ChecklistItem[]) {
  const required = items.filter(i => !i.optional);
  return { percent: required.length ? Math.round(required.filter(i => i.done).length / required.length * 100) : 100, open: required.filter(i => !i.done) };
}
export const matchReasons = (reasons: string[]) => reasons.filter(Boolean).slice(0, 2);
export function replyConversation<T extends { job_id?: string | null | undefined; application_id?: string | null | undefined; can_reply: boolean; closed: boolean; blocked: boolean }>(rows: T[], jobId: string, applicationId: string) {
  return rows.find(c => (c.application_id === applicationId || c.job_id === jobId) && c.can_reply && !c.closed && !c.blocked);
}
/** What the candidate sees for each status the employer sets. */
export const CANDIDATE_STATUS: Record<ApplicationStatus, { label: string; className: string }> = {
  applied: { label: APPLICATION_STATUS_LABEL.applied, className: "bg-primary/10 text-primary" },
  reviewed: { label: "Shortlisted", className: "bg-muted text-ink" },
  interview: { label: APPLICATION_STATUS_LABEL.interview, className: "bg-match-strong text-match-strong-foreground" },
  hired: { label: APPLICATION_STATUS_LABEL.hired, className: "bg-match-strong text-match-strong-foreground" },
  not_a_fit: { label: "Not selected", className: "bg-destructive/10 text-destructive" },
};
