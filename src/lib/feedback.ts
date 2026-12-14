import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** "Not a fit" reasons (stored values → employer labels). */
export const NOT_FIT_REASONS = {
  position_filled: "Position filled",
  more_experience: "Looking for more experience",
  different_skills: "Different skills needed",
  schedule_location: "Schedule or location doesn't fit",
  other: "Other",
} as const;
export type NotFitReason = keyof typeof NOT_FIT_REASONS;
export const NOT_FIT_NOTE_MAX = 500;

/** What the job seeker reads for each shared reason ("other" shows only the note). */
export const SEEKER_REASON_TEXT: Record<NotFitReason, string | null> = {
  position_filled: "The position has been filled.",
  more_experience: "They were looking for someone with more experience for this role.",
  different_skills: "They needed a different set of skills for this role.",
  schedule_location: "The schedule or location wasn't the right match.",
  other: null,
};

export const reasonLabel = (r: string) => (r in NOT_FIT_REASONS ? NOT_FIT_REASONS[r as NotFitReason] : r);
export const seekerReasonText = (r: string) => (r in SEEKER_REASON_TEXT ? SEEKER_REASON_TEXT[r as NotFitReason] : null);

export const WAITING_DAYS = 7;
/** Applied/reviewed and untouched for more than 7 days. */
export function isWaiting(a: { status: string; updated_at: string }, now = Date.now()): boolean {
  if (a.status !== "applied" && a.status !== "reviewed" && a.status !== "interview") return false; // interview added Dec 6 (no decision after interview = waiting)
  const t = new Date(a.updated_at).getTime();
  return Number.isFinite(t) && now - t > WAITING_DAYS * 86_400_000;
}

const feedbackSchema = z.object({
  application_id: z.string(),
  reason: z.string(),
  note: z.string().nullable(),
  shared: z.boolean(),
});
export type ApplicationFeedback = z.infer<typeof feedbackSchema>;

export async function markNotFit(applicationId: string, reason: NotFitReason, note: string, share: boolean): Promise<void> {
  const clean = note.trim().slice(0, NOT_FIT_NOTE_MAX);
  const { error } = await supabase.rpc("employer_mark_not_fit", {
    _application_id: applicationId, _reason: reason, _share: share, ...(clean ? { _note: clean } : {}),
  });
  if (error) throw new Error(error.message || "Something went wrong. Please try again.");
}

/** Feedback rows the caller may see (RLS: employers their own, seekers only shared). */
export async function getFeedback(ids: string[]): Promise<ApplicationFeedback[]> {
  if (!ids.length) return [];
  const { data, error } = await supabase.from("application_feedback").select("application_id, reason, note, shared").in("application_id", ids);
  if (error) throw new Error(error.message);
  return z.array(feedbackSchema).parse(data ?? []);
}

/** B7: who wrote each Not a fit note (employer team / admin only). */
const authorSchema = z.object({ application_id: z.string(), by_name: z.string().nullable().transform((v) => v ?? ""), by_me: z.boolean().nullable().transform((v) => !!v) });
export type FeedbackAuthor = z.infer<typeof authorSchema>;
export async function getFeedbackAuthors(ids: string[]): Promise<FeedbackAuthor[]> {
  if (!ids.length) return [];
  const call = supabase.rpc.bind(supabase) as unknown as (n: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
  const { data, error } = await call("application_feedback_authors", { _ids: ids });
  if (error) throw new Error(error.message);
  return z.array(authorSchema).parse(data ?? []);
}
export const feedbackAuthorsQuery = (userId: string, ids: string[]) =>
  queryOptions({ queryKey: ["employer", "feedback-authors", userId, [...ids].sort()], queryFn: () => getFeedbackAuthors(ids), enabled: !!userId && ids.length > 0 });

export const feedbackQuery = (userId: string, ids: string[]) =>
  queryOptions({ queryKey: ["application-feedback", userId, [...ids].sort()], queryFn: () => getFeedback(ids), enabled: ids.length > 0 });
