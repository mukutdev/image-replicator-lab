import { DESCRIPTION_MAX, DESCRIPTION_MIN_TEXT, htmlToText, toEditorHtml } from "@/lib/rich-text";
import { z } from "zod";
import type { ApplicationStatus, EmploymentType, JobStatus, PostType, WorkArrangement } from "@/lib/db/types";
import { findMarket } from "@/mocks/markets";

export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  draft: "Draft",
  pending_approval: "In review",
  active: "Live",
  paused: "Paused",
  closed: "Closed",
  expired: "Closed",
  rejected: "Closed",
};

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  applied: "Applied",
  reviewed: "Reviewed",
  interview: "Interview",
  hired: "Hired",
  not_a_fit: "Not a fit",
};

export const APPLICATION_STATUS_CLASS: Record<ApplicationStatus, string> = {
  applied: "bg-primary/10 text-primary",
  reviewed: "bg-muted text-muted-foreground",
  interview: "bg-featured/15 text-ink",
  hired: "bg-match-strong text-match-strong-foreground",
  not_a_fit: "bg-destructive/10 text-destructive",
};

export const APPLICATION_STATUSES = Object.keys(APPLICATION_STATUS_LABEL) as ApplicationStatus[];

/** Employer-facing pipeline names (database values stay the same). */
export const EMPLOYER_STATUS_LABEL: Record<ApplicationStatus, string> = {
  applied: "New",
  reviewed: "Shortlisted",
  interview: "Interview",
  hired: "Hired",
  not_a_fit: "Not a fit",
};

/** One grey hint line per pipeline tab. */
export const STAGE_HINT: Partial<Record<ApplicationStatus, string>> = {
  applied: "Review new applicants and shortlist the ones you like.",
  reviewed: "Message them or invite them to interview.",
  interview: "Talk to them, then mark Hired or Not a fit.",
  hired: "Finished. Candidates were notified by email.",
  not_a_fit: "Finished. Candidates were notified by email.",
};

/** The recommended next move for each stage. */
export const NEXT_STEP: Partial<Record<ApplicationStatus, { to: ApplicationStatus; label: string; explain: string; hint?: string }>> = {
  applied: { to: "reviewed", label: "Shortlist", explain: "Keep this applicant on your shortlist so you can message them next.", hint: "Move this candidate to your shortlist — your list of top picks to contact. The candidate is not notified." },
  reviewed: { to: "interview", label: "Invite to interview", explain: "They get an email that you want to interview them." },
  interview: { to: "hired", label: "Mark as hired", explain: "This tells them they got the job and sends them an email." },
};

/** Moves that email the candidate need a confirmation first. */
export function statusConfirmCopy(status: ApplicationStatus, name: string): { title: string; body: string } | null {
  if (status === "hired") return { title: `Mark ${name} as hired?`, body: "This emails the candidate. Continue? Any referral bonus becomes due." };
  if (status === "interview") return { title: `Invite ${name} to interview?`, body: "They'll get an email." };
  return null;
}

export const EMPLOYMENT: Record<string, EmploymentType> = {
  "Full-time": "full_time", "Part-time": "part_time", Temporary: "temporary", Contract: "contract", Internship: "internship",
};
export const ARRANGEMENT: Record<string, WorkArrangement> = { "On-site": "on_site", Hybrid: "hybrid", Remote: "remote" };
export const labelOf = <V extends string>(map: Record<string, V>, v: V) => Object.keys(map).find((k) => map[k] === v) ?? v;

export type ExperienceLevel = "any" | "entry" | "mid" | "senior";
export const EXPERIENCE: Record<string, ExperienceLevel> = { "Any level": "any", "Entry level": "entry", "Mid level": "mid", "Senior level": "senior" };
export const EXPERIENCE_LEVEL_LABEL: Record<ExperienceLevel, string> = { any: "Any level", entry: "Entry level", mid: "Mid level", senior: "Senior level" };
export const experienceLevelLabel = (v: string | null | undefined) => (v && v !== "any" && v in EXPERIENCE_LEVEL_LABEL ? EXPERIENCE_LEVEL_LABEL[v as ExperienceLevel] : null);

/** "120 Main St, Lakewood, NJ 08701" or "Lakewood, NJ" → parts. */
export function parseLocation(text: string): { address: string | null; city: string; state: string; zip: string | null } | null {
  const m = text.trim().match(/^(?:(.+?),\s*)?([^,]+?),\s*([A-Za-z]{2})(?:\s+(\d{5}))?$/);
  if (!m) return null;
  return { address: m[1]?.trim() || null, city: m[2]!.trim(), state: m[3]!.toUpperCase(), zip: m[4] ?? null };
}

export const SUBMITTED_FOR_REVIEW = "Submitted for review";
export const PAID_DRAFT = "Saved as draft. Pack credits and monthly plans are coming soon.";

export const jobFormSchema = z
  .object({
    title: z.string().trim().min(3, "Enter a job title (at least 3 characters)").max(120),
    description: z.string().refine((v) => htmlToText(v).length >= DESCRIPTION_MIN_TEXT, "Description must be at least 30 characters").refine((v) => v.length <= DESCRIPTION_MAX, "Description is too long (max 10,000 characters)"),
    category: z.string().min(1, "Choose a category"),
    employment: z.string().refine((v) => v in EMPLOYMENT, "Choose an employment type"),
    location: z.string().refine((v) => !!parseLocation(v), "Pick a location like “Lakewood, NJ” from the list"),
    min: z.string(),
    max: z.string(),
    commission: z.boolean().optional(),
  })
  .refine((v) => !v.min || !v.max || +v.max >= +v.min, { message: "Maximum salary must be at least the minimum", path: ["max"] });

export type JobFormErrors = Partial<Record<"title" | "description" | "category" | "employment" | "location" | "min" | "max" | "salary" | "appEmail", string>>;

export const SALARY_ZERO_MIN = "The minimum can't be $0. For a commission-only job, tick Commission only.";
/** Aron #45: lowest believable pay per period ($1–2 a year was accepted). */
export const SALARY_FLOOR: Record<string, number> = { hour: 5, day: 40, week: 150, month: 500, year: 5000 };
const PERIOD_WORD: Record<string, string> = { hour: "an hour", day: "a day", week: "a week", month: "a month", year: "a year" };
export function validateSalary(min: string, max: string, postType?: PostType, commission = false, period?: string): JobFormErrors {
  const errors: JobFormErrors = {};
  if (commission) return errors; // Commission only: no numbers needed (shown as "Commission only")
  if (min && (!Number.isFinite(Number(min)) || Number(min) < 0)) errors.min = "Enter a valid minimum salary.";
  else if (min && Number(min) === 0) errors.min = SALARY_ZERO_MIN;
  if (max && (!Number.isFinite(Number(max)) || Number(max) < 0)) errors.max = "Enter a valid maximum salary.";
  else if (max && Number(max) === 0) errors.max = "The maximum can't be $0.";
  if (min && max && Number(max) < Number(min)) errors.max = "Maximum salary must be at least the minimum";
  const floor = period ? SALARY_FLOOR[period] : undefined;
  if (floor) {
    const low = `That looks too low for pay ${PERIOD_WORD[period!]}. Check the amount or change "per ${period}".`;
    if (!errors.min && min && Number(min) > 0 && Number(min) < floor) errors.min = low;
    if (!errors.max && max && Number(max) > 0 && Number(max) < floor) errors.max = low;
  }
  if (postType === "free" && (!min || !max)) {
    errors.salary = "Free posts need a salary range, shown on the listing.";
    if (!min) errors.min = "Enter the minimum salary for a free post.";
    if (!max) errors.max = "Enter the maximum salary for a free post.";
  }
  return errors;
}

/** Validates the form; free posts also need both salary numbers. */
export function validateJobForm(v: z.input<typeof jobFormSchema>, postType?: PostType, period?: string): JobFormErrors {
  const r = jobFormSchema.safeParse(v);
  const errs: JobFormErrors = {};
  if (!r.success) for (const i of r.error.issues) errs[i.path[0] as keyof JobFormErrors] ??= i.message;
  return { ...errs, ...validateSalary(v.min, v.max, postType, !!v.commission, period) };
}

/** Joins the extra sections into one HTML description. */
export function composeDescription(d: { description: string; responsibilities: string; requirements: string; benefits: string }) {
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const block = (t: string, body: string) => {
    const lines = body.split("\n").map((l) => l.trim().replace(/^-\s*/, "")).filter(Boolean);
    return lines.length ? `<p><strong>${t}</strong></p><ul>${lines.map((l) => `<li><p>${esc(l)}</p></li>`).join("")}</ul>` : "";
  };
  return toEditorHtml(d.description.trim()) + block("Responsibilities", d.responsibilities) + block("Requirements", d.requirements) + block("Benefits", d.benefits);
}

export function locationFields(text: string) {
  const loc = parseLocation(text)!;
  return { ...loc, market_slug: findMarket(text)?.slug ?? null };
}
