import { employerName } from "@/lib/job-employer";
import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PRESCREEN } from "@/config/prescreen";

const mode = z.enum(["off", "written", "ai"]);
const media = z.enum(["choose", "voice", "video"]);
export const prescreenSchema = z.object({
  mode, media: media.nullable().transform(v => v ?? "choose"), required: z.boolean(), follow_ups: z.boolean(),
  questions: z.array(z.object({ id: z.string().optional(), text: z.string(), required: z.boolean() })),
  allowance: z.number(), used: z.number(), completed: z.number(),
  balance_cents: z.number().optional(), extra_limit_cents: z.number().nullable().optional(), extra_spent_cents: z.number().optional(),
  price_voice_cents: z.number().optional(), price_video_cents: z.number().optional(),
  pooled: z.boolean().optional(), plan_label: z.string().nullable().optional(), voice_free: z.boolean().optional(), period_end: z.string().nullable().optional(),
});
/** Plan-pooled interview wording; null when this job uses its own allowance. */
export function pooledUsageText(p: Pick<JobPrescreen, "pooled" | "plan_label" | "voice_free" | "used" | "allowance">): string | null {
  if (!p.pooled) return null;
  if (p.voice_free) return `Voice interviews are free. Video: ${p.used} of ${p.allowance} this month`;
  return `Interviews this month: ${p.used} of ${p.allowance} – shared across your ${p.plan_label ?? "monthly"} plan posts`;
}
export type JobPrescreen = z.infer<typeof prescreenSchema>;
export const prescreenInputSchema = z.object({
  mode, media, required: z.boolean(), follow_ups: z.boolean(),
  questions: z.array(z.object({ text: z.string().trim().min(5).max(300), required: z.boolean() })).max(PRESCREEN.maxQuestions),
}).superRefine((v, ctx) => {
  if (v.mode !== "off" && v.questions.length < 1) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["questions"], message: "Add at least one question." });
});
export type PrescreenInput = z.infer<typeof prescreenInputSchema>;
export const publicPrescreenSchema = z.object({ mode, questions: z.number().default(0), full: z.boolean().default(false) });
export type PublicPrescreen = z.infer<typeof publicPrescreenSchema>;

export async function getJobPrescreen(jobId: string): Promise<JobPrescreen> {
  const { data, error } = await supabase.rpc("employer_get_prescreen", { _job_id: jobId });
  if (error) throw new Error(error.message);
  return prescreenSchema.parse(data);
}
export function prescreenQuery(userId: string, jobId: string) {
  return queryOptions({ queryKey: ["employer", "prescreen", userId, jobId], queryFn: () => getJobPrescreen(jobId) });
}
export async function saveJobPrescreen(jobId: string, input: PrescreenInput) {
  const p = prescreenInputSchema.parse({ ...input, questions: input.mode === "off" ? [] : input.questions });
  const { data, error } = await supabase.rpc("employer_save_prescreen", {
    _job_id: jobId, _mode: p.mode, _media: p.media, _required: p.required, _follow_ups: p.follow_ups, _questions: p.questions,
  });
  if (error) throw new Error(error.message);
  if (data && typeof data === "object" && !Array.isArray(data) && data["ok"] === false) throw new Error(String(data["message"] ?? "Could not save interview questions."));
  return data;
}
export async function suggestQuestions(jobId: string): Promise<string[]> {
  const { data, error } = await supabase.functions.invoke("prescreen-ai", { body: { action: "suggest_questions", job_id: jobId } });
  if (error) {
    const response = error.context;
    if (response instanceof Response) {
      const body = await response.clone().json().catch(() => null);
      if (body?.message) throw new Error(body.message);
    }
    throw new Error(error.message);
  }
  const result = z.object({ ok: z.boolean(), questions: z.array(z.string()).optional(), message: z.string().optional() }).parse(data);
  if (!result.ok) throw new Error(result.message || "Could not suggest questions.");
  return z.array(z.string().trim().min(5).max(300)).min(1).max(PRESCREEN.maxQuestions).parse(result.questions);
}
export async function getPublicPrescreen(jobId: string) {
  const { data, error } = await supabase.rpc("public_job_prescreen", { _job_id: jobId });
  if (error) throw new Error(error.message);
  return publicPrescreenSchema.parse(data ?? { mode: "off" });
}
export function publicPrescreenQuery(jobId: string) {
  return queryOptions({ queryKey: ["public-prescreen", jobId], queryFn: () => getPublicPrescreen(jobId) });
}
export function prescreenBadge(p: Pick<JobPrescreen, "mode" | "completed">) {
  return p.mode === "off" ? null : `Screening · ${p.completed} done`;
}
export function publicPrescreenText(p: PublicPrescreen) {
  if (p.mode === "off") return null;
  if (p.full) return "Interview spots are full right now; you can still apply.";
  return p.mode === "written" ? `After you apply: ${p.questions} short written questions.` : "After you apply: a short voice or video interview (about 10 minutes).";
}

// ---------- Candidate interview page (part B) ----------

/** Recordings over this size are rejected before upload. */
export const INTERVIEW_MAX_BYTES = 25 * 1024 * 1024;

const interviewQuestion = z.object({ id: z.string(), text: z.string(), required: z.boolean(), position: z.number() });
const interviewAnswer = z.object({
  id: z.string(), question_id: z.string().nullable(), follow_up_of: z.string().nullable(),
  prompt: z.string(), has_media: z.boolean(), written_text: z.string().nullable(),
  follow_up_prompt: z.string().nullable(), retakes: z.number().default(0),
});
/** Shape returned by the my_prescreen RPC (status "none" means no session for the application). */
export const myPrescreenSchema = z.object({
  session_id: z.string().optional(),
  status: z.enum(["none", "invited", "in_progress", "submitted", "processed", "failed"]),
  mode: z.enum(["written", "ai"]).optional(),
  media: media.nullable().optional(),
  media_choice: media.optional(),
  required: z.boolean().optional(),
  follow_ups: z.boolean().default(true),
  answer_seconds: z.number().default(PRESCREEN.answerSeconds),
  retakes: z.number().default(PRESCREEN.retakes),
  full: z.boolean().default(false),
  question_count: z.number().default(0),
  questions: z.array(interviewQuestion).default([]),
  answers: z.array(interviewAnswer).default([]),
  debrief_ready: z.boolean().optional(),
});
export type MyPrescreen = z.infer<typeof myPrescreenSchema>;

export async function getMyPrescreen(applicationId: string): Promise<MyPrescreen> {
  const { data, error } = await supabase.rpc("my_prescreen", { _application_id: applicationId });
  if (error) throw new Error(error.message);
  return myPrescreenSchema.parse(data);
}
export function myPrescreenQuery(userId: string, applicationId: string) {
  return queryOptions({ queryKey: ["candidate", "interview", userId, applicationId], queryFn: () => getMyPrescreen(applicationId) });
}

const interviewSessionSchema = z.object({
  id: z.string(), application_id: z.string(), job_id: z.string(),
  mode: z.enum(["written", "ai"]), media: z.string().nullable(), status: z.string(),
});
/** The session row behind /candidate/interview/$sessionId; null when it doesn't exist or isn't the candidate's. */
export async function getInterviewSession(sessionId: string) {
  const { data, error } = await supabase.from("prescreen_sessions")
    .select("id, application_id, job_id, mode, media, status").eq("id", sessionId).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? interviewSessionSchema.parse(data) : null;
}

/** Job title + company name shown on the interview page, read through the candidate's own application. */
export async function getInterviewJob(applicationId: string): Promise<{ title: string; company: string } | null> {
  const { data, error } = await supabase.from("applications")
    .select("id, job:jobs(title, employer_label, company:companies(name))").eq("id", applicationId).maybeSingle();
  if (error) throw new Error(error.message);
  const job = data?.job;
  return job ? { title: job.title, company: employerName(job, "the employer") } : null;
}

/** The candidate's own interview sessions, for the Applications page links. */
export async function myInterviewSessions(userId: string) {
  const { data, error } = await supabase.from("prescreen_sessions")
    .select("id, application_id, status, mode").eq("candidate_id", userId);
  if (error) throw new Error(error.message);
  return z.array(z.object({ id: z.string(), application_id: z.string(), status: z.string(), mode: z.string() })).parse(data ?? []);
}

/** Interview link label on the Applications page. */
export function interviewLinkLabel(status: string): "Start" | "Continue" | "Done" {
  return status === "invited" ? "Start" : status === "in_progress" ? "Continue" : "Done";
}

/** The session created for a fresh application (used by the post-apply "Next step" prompt). */
export async function findInterviewSession(applicationId: string): Promise<string | null> {
  const { data, error } = await supabase.from("prescreen_sessions").select("id").eq("application_id", applicationId).maybeSingle();
  if (error) return null;
  return data?.id ?? null;
}

function rpcFailure(data: unknown): string | null {
  if (data && typeof data === "object" && !Array.isArray(data) && (data as Record<string, unknown>)["ok"] === false) {
    return String((data as Record<string, unknown>)["message"] ?? "Something went wrong. Please try again.");
  }
  return null;
}

export async function startPrescreen(sessionId: string, chosenMedia: "voice" | "video", consent: boolean) {
  const { data, error } = await supabase.rpc("start_prescreen", { _session_id: sessionId, _media: chosenMedia, _consent: consent });
  if (error) throw new Error(error.message);
  // ok:false means no interview spot (allowance/credit); the application itself stands.
  const msg = rpcFailure(data); if (msg) return { full: true as const, message: msg };
  return { full: false as const, data };
}
export async function submitPrescreen(sessionId: string) {
  const { data, error } = await supabase.rpc("submit_prescreen", { _session_id: sessionId });
  if (error) throw new Error(error.message);
  const msg = rpcFailure(data); if (msg) throw new Error(msg);
  return data;
}
export async function saveWrittenAnswer(sessionId: string, questionId: string, text: string) {
  const { error } = await supabase.rpc("save_prescreen_answer", { _session_id: sessionId, _question_id: questionId, _written_text: text });
  if (error) throw new Error(error.message);
}
/** Saves a recorded answer (question or follow-up) and returns the new answer id. */
export async function saveMediaAnswer(sessionId: string, questionId: string | null, followUpOf: string | null, path: string, durationSec: number) {
  const { data, error } = await supabase.rpc("save_prescreen_answer", {
    _session_id: sessionId,
    // The RPC takes null for follow-up answers; the generated type marks it required.
    _question_id: questionId as string,
    ...(followUpOf ? { _follow_up_of: followUpOf } : {}),
    _media_path: path,
    _duration_sec: Math.round(durationSec),
  });
  if (error) throw new Error(error.message);
  return data;
}

/** Asks the AI for a follow-up question; any failure just means "no follow-up". */
export async function requestFollowUp(answerId: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.functions.invoke("prescreen-ai", { body: { action: "answer", answer_id: answerId } });
    if (error) return null;
    const parsed = z.object({ follow_up: z.string().nullable().optional() }).passthrough().parse(data ?? {});
    return parsed.follow_up ?? null;
  } catch {
    return null;
  }
}

/** File extension for a recorder mimeType (webm or mp4 only). */
export function mediaExt(mimeType: string): "mp4" | "webm" {
  return mimeType.includes("mp4") ? "mp4" : "webm";
}

/** Uploads one recorded answer to the interviews bucket and returns its path. */
export async function uploadInterviewAnswer(userId: string, sessionId: string, blob: Blob): Promise<string> {
  if (blob.size > INTERVIEW_MAX_BYTES) throw new Error("This answer is too long. Please record a shorter one.");
  const ext = mediaExt(blob.type);
  const path = `${userId}/${sessionId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("interviews").upload(path, blob, { contentType: blob.type || undefined });
  if (error) throw new Error(error.message);
  return path;
}

export interface PendingStep {
  questionIndex: number;
  questionId: string;
  required: boolean;
  prompt: string;
  /** Set when this step is the follow-up of an already-saved answer. */
  followUpOf: string | null;
}

/** Where a resumed interview continues: first unanswered question, or a saved answer whose follow-up is still pending. */
export function firstPendingStep(p: MyPrescreen): PendingStep | null {
  for (let i = 0; i < p.questions.length; i++) {
    const q = p.questions[i];
    if (!q) continue;
    const answer = p.answers.find((a) => a.question_id === q.id);
    if (!answer) return { questionIndex: i, questionId: q.id, required: q.required, prompt: q.text, followUpOf: null };
    if (answer.follow_up_prompt && !p.answers.some((a) => a.follow_up_of === answer.id)) {
      return { questionIndex: i, questionId: q.id, required: true, prompt: answer.follow_up_prompt, followUpOf: answer.id };
    }
  }
  return null;
}

// ---------- Employer results, compare and candidate tips (part C) ----------

const scorecardEntry = z.object({
  requirement: z.string(),
  rating: z.enum(["strong", "partial", "not_shown"]),
  evidence: z.string().nullable().default(null),
});
const resultAnswer = z.object({
  id: z.string(), question_id: z.string().nullable(), follow_up_of: z.string().nullable(),
  prompt: z.string(), media_path: z.string().nullable(), duration_sec: z.number().nullable(),
  written_text: z.string().nullable(), transcript: z.string().nullable(), media_deleted: z.boolean().default(false),
});
/** One row of the employer_prescreen_results RPC. */
export const prescreenResultSchema = z.object({
  session_id: z.string(), application_id: z.string(), candidate_id: z.string(), candidate_name: z.string(),
  status: z.string(), mode: z.string(), media: z.string().nullable(), submitted_at: z.string().nullable(),
  summary: z.string().nullable(), scorecard: z.array(scorecardEntry).default([]), answers: z.array(resultAnswer).default([]),
});
export type PrescreenResult = z.infer<typeof prescreenResultSchema>;
export type ScorecardEntry = z.infer<typeof scorecardEntry>;

export async function getPrescreenResults(jobId: string): Promise<PrescreenResult[]> {
  const { data, error } = await supabase.rpc("employer_prescreen_results", { _job_id: jobId });
  if (error) throw new Error(error.message);
  return z.array(prescreenResultSchema).parse(data ?? []);
}
export function prescreenResultsQuery(userId: string, jobId: string) {
  return queryOptions({ queryKey: ["employer", "prescreen-results", userId, jobId], queryFn: () => getPrescreenResults(jobId) });
}

export const RESULT_STATUS: Record<string, { label: string; className: string }> = {
  invited: { label: "Invited", className: "bg-muted text-ink" },
  in_progress: { label: "In progress", className: "bg-muted text-ink" },
  submitted: { label: "Reviewing…", className: "bg-primary/10 text-primary" },
  processed: { label: "Ready", className: "bg-match-strong text-match-strong-foreground" },
  failed: { label: "Summary not available", className: "bg-destructive/10 text-destructive" },
};
export function resultStatusChip(status: string) {
  return RESULT_STATUS[status] ?? RESULT_STATUS["invited"]!;
}

/** Ready first, then Reviewing, In progress, Invited; failed last. */
const STATUS_ORDER = ["processed", "submitted", "in_progress", "invited", "failed"];
export function sortResults(rows: PrescreenResult[]): PrescreenResult[] {
  return [...rows].sort((a, b) => {
    const status = STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
    if (status || a.status !== "processed") return status;
    return b.scorecard.filter(e => e.rating === "strong").length - a.scorecard.filter(e => e.rating === "strong").length;
  });
}

/** Mini scorecard for list cards, e.g. "3 Strong · 1 Partial · 2 Not shown". */
export function scorecardCounts(scorecard: ScorecardEntry[]): string {
  const c: Record<ScorecardEntry["rating"], number> = { strong: 0, partial: 0, not_shown: 0 };
  for (const e of scorecard) c[e.rating]++;
  const parts: string[] = [];
  if (c.strong) parts.push(`${c.strong} Strong`);
  if (c.partial) parts.push(`${c.partial} Partial`);
  if (c.not_shown) parts.push(`${c.not_shown} Not shown`);
  return parts.join(" · ");
}

export const RATING_CHIP: Record<ScorecardEntry["rating"], { label: string; className: string }> = {
  strong: { label: "Strong", className: "bg-match-strong text-match-strong-foreground" },
  partial: { label: "Partial", className: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" },
  not_shown: { label: "Not shown", className: "bg-muted text-muted-foreground" },
};

/** Fresh 10-minute signed URL for one recorded answer, made when the employer opens it. */
export async function getInterviewMediaUrl(mediaPath: string): Promise<string> {
  const { data, error } = await supabase.storage.from("interviews").createSignedUrl(mediaPath, 600);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

/** The applicant's interview session, for the applicants panel line. */
export async function getApplicantInterview(applicationId: string): Promise<{ id: string; status: string } | null> {
  const { data, error } = await supabase.from("prescreen_sessions").select("id, status").eq("application_id", applicationId).maybeSingle();
  if (error) return null;
  return data;
}
export function applicantInterviewText(status: string): { text: string; ready: boolean } {
  if (status === "processed") return { text: "Ready – view answers", ready: true };
  if (status === "submitted") return { text: "Reviewing…", ready: false };
  return { text: "Not done yet", ready: false };
}

const debriefSchema = z.object({
  strengths: z.array(z.string()).default([]),
  improve: z.array(z.string()).default([]),
  next_time: z.string().default(""),
});
export type PrescreenDebrief = z.infer<typeof debriefSchema>;
/** Tips for the job seeker after a "Not selected" with an interview; null when none is available. */
export async function getMyPrescreenDebrief(applicationId: string): Promise<PrescreenDebrief | null> {
  const { data, error } = await supabase.rpc("my_prescreen_debrief", { _application_id: applicationId });
  if (error || data == null) return null;
  return debriefSchema.parse(data);
}
// ---------- Compare: AI recommendation ----------
const fitSchema = z.enum(["strong", "good", "partial", "weak"]);
export const compareResultSchema = z.object({
  ok: z.boolean(),
  recommended_session_id: z.string().nullable().optional(),
  headline: z.string().nullable().optional(),
  why: z.array(z.string()).default([]),
  candidates: z.array(z.object({
    session_id: z.string(),
    fit: fitSchema.catch("partial"),
    strengths: z.array(z.string()).default([]),
    gaps: z.array(z.string()).default([]),
    risks: z.array(z.string()).default([]),
  })).default([]),
  verify_next: z.array(z.string()).default([]),
  missing_info: z.array(z.string()).default([]),
  message: z.string().nullable().optional(),
});
export type CompareResult = z.infer<typeof compareResultSchema>;
export const FIT_CHIP: Record<z.infer<typeof fitSchema>, { label: string; className: string }> = {
  strong: { label: "Strong fit", className: "bg-match-strong text-match-strong-foreground" },
  good: { label: "Good fit", className: "bg-primary/10 text-primary" },
  partial: { label: "Partial fit", className: "bg-featured/15 text-ink" },
  weak: { label: "Weak fit", className: "bg-muted text-muted-foreground" },
};

/** Explicit, employer-requested AI comparison of 2–3 screenings. Server messages are shown as-is. */
export async function compareInterviews(jobId: string, sessionIds: string[]): Promise<CompareResult> {
  const { data, error } = await supabase.functions.invoke("prescreen-ai", { body: { action: "compare", job_id: jobId, session_ids: sessionIds } });
  if (error) {
    const response = (error as { context?: unknown }).context;
    if (response instanceof Response) {
      const body = await response.clone().json().catch(() => null);
      if (body?.message) throw new Error(body.message);
    }
    throw new Error(error.message);
  }
  const result = compareResultSchema.parse(data);
  if (!result.ok) throw new Error(result.message || "Could not get a recommendation.");
  return result;
}
