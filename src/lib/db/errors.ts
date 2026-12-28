/** Turns database errors from the contract into friendly messages. */
type DbError = { message?: string; code?: string; details?: string | null; hint?: string | null } | null | undefined;

const RULES: Array<[RegExp, string]> = [
  [/companies_owner_id_key/, "You already have a company profile."],
  [/free_post_shows_salary/, "Free posts need a salary range, shown on the listing."],
  [/one_open_free_post_per_company/, "You already have an open free post. Close it or choose a paid post."],
  [/Paid posts are submitted after payment/i, "Saved as draft. Complete payment before submitting this paid post."],
  [/add your full name to your profile/i, "Enter your full name so the employer knows who you are."],
  [/applications_job_id_candidate_id_key/, "You've already applied to this job."],
  [/These job fields can only be changed by JobsAnytime/i, "Some of these details can only be changed by JobsAnytime."],
  [/Closed or expired jobs cannot be edited/i, "Closed or expired jobs can't be edited."],
  [/post type can only change while the job is a draft/i, "The post type can only change while the job is a draft."],
  [/Job status cannot change/i, "This job can't be moved to that status."],
  [/Admins only/i, "Only JobsAnytime admins can do this."],
  [/Job is not waiting for approval/i, "This job isn't waiting for approval."],
  [/A reason is required/i, "Please give a reason."],
  [/You cannot suspend yourself/i, "You can't suspend your own account."],
  [/Invalid job type/i, "Invalid job type"],
  [/Choose per hour, week, month or year for the minimum pay/i, "Choose per hour, week, month or year for the minimum pay"],
  [/Not signed in|JWT|not authenticated/i, "Please sign in to continue."],
  [/row-level security|permission denied/i, "You don't have permission to do that."],
];

export function friendlyError(err: DbError | unknown, fallback = "Something went wrong. Please try again."): string {
  const e = err as DbError;
  const text = [e?.message, e?.details, e?.hint].filter(Boolean).join(" ");
  for (const [re, msg] of RULES) if (re.test(text)) return msg;
  return fallback;
}

/** PostgREST code for a page that starts past the last row. */
export const RANGE_PAST_END = "PGRST103";
/** Paged read result; a page past the end is an empty page, never an error. */
export function rangeOrEmpty<T>(res: { data: T[] | null; error: unknown; count?: number | null }): { rows: T[]; total: number } {
  if ((res.error as { code?: string } | null)?.code === RANGE_PAST_END) return { rows: [], total: res.count ?? 0 };
  return { rows: unwrap(res) ?? [], total: res.count ?? 0 };
}

/** Message shown when deleting a job that already has applicants is blocked. */
export const JOB_HAS_APPLICANTS = "This job has applicants, so it can't be deleted. You can close it instead.";
/** Message shown after editing title/description of a live job. */
export const CHANGES_SENT_FOR_REVIEW = "Changes sent for review.";
export const SAMPLE_JOB_NO_APPLY = "This is a sample job and can't receive applications.";

export class DbFriendlyError extends Error {
  constructor(message: string, public override readonly cause?: unknown) {
    super(message);
    this.name = "DbFriendlyError";
  }
}

/** Throws a friendly error if the result has one; otherwise returns data. */
export function unwrap<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw new DbFriendlyError(friendlyError(res.error), res.error);
  return res.data;
}
