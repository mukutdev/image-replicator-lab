import type { ApplicationStatus } from "@/lib/db/types";
import type { ChecklistItem } from "@/lib/get-started";

export type ApplicationFilter = "all" | "active" | "closed";
export const hasDecision = (status: ApplicationStatus) => status === "hired" || status === "not_a_fit";
export function applicationStep(status: ApplicationStatus) {
  return { applied: 0, reviewed: 1, interview: 2, hired: 3, not_a_fit: 3 }[status];
}
export function profileProgress(items: ChecklistItem[]) {
  return { percent: Math.round(items.filter(i => i.done).length / items.length * 100), open: items.filter(i => !i.done) };
}
export const matchReasons = (reasons: string[]) => reasons.filter(Boolean).slice(0, 2);
export function replyConversation<T extends { job_id?: string | null | undefined; application_id?: string | null | undefined; can_reply: boolean; closed: boolean; blocked: boolean }>(rows: T[], jobId: string, applicationId: string) {
  return rows.find(c => (c.application_id === applicationId || c.job_id === jobId) && c.can_reply && !c.closed && !c.blocked);
}