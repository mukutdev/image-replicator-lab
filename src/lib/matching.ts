import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Employer matching, candidate search and seeker invites — backed by Supabase RPCs. */

export const MATCHES_LIMIT = 25;
export const SEARCH_PAGE_SIZE = 20;
export const INVITE_MESSAGE_MAX = 500;
export const SEEKER_MATCHES_LIMIT = 20;
/** AI candidate search kicks in at 2+ typed characters. */
export const AI_SEARCH_MIN_CHARS = 2;

const experienceEntry = z.object({
  title: z.string().optional().default(""),
  company: z.string().optional().default(""),
  start: z.string().nullable().optional(),
  end: z.string().nullable().optional(),
});

const candidateSchema = z.object({
  candidate_id: z.string(),
  display_name: z.string(),
  headline: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  years_experience: z.number().nullable().optional(),
  skills: z.array(z.string()).optional().default([]),
  recent_titles: z.array(z.string()).optional().default([]),
  experience: z.array(experienceEntry).optional().default([]),
  // Server returns tiers, never numeric scores; rows arrive sorted best first.
  tier: z.enum(["strong", "good", "potential"]).nullable().optional(),
  reasons: z.array(z.string()).optional().default([]),
  contacted: z.boolean().optional().default(false),
  applied: z.boolean().optional().default(false),
  invited: z.boolean().optional().default(false),
  can_see_full: z.boolean().optional().default(false),
  referred_by_name: z.string().nullable().optional(),
  referral_bonus: z.number().nullable().optional(),
  referral_flagged: z.boolean().optional(),
});
export type MatchedCandidate = z.infer<typeof candidateSchema>;

const searchRowSchema = candidateSchema.extend({ rank: z.number().optional(), total: z.number().optional() });

const inviteSchema = z.object({
  id: z.string(),
  status: z.enum(["sent", "applied", "declined"]),
  message: z.string().nullable().optional(),
  created_at: z.string(),
  job_id: z.string(),
  job_title: z.string(),
  job_slug: z.string(),
  job_status: z.string(),
  company_name: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
});
export type JobInvite = z.infer<typeof inviteSchema>;

export const INVITE_STATUS_LABEL: Record<JobInvite["status"], string> = {
  sent: "New",
  applied: "Applied",
  declined: "Declined",
};

/** RPC errors carry friendly messages — surface them as-is. */
function raise(error: { message?: string } | null): never {
  throw new Error(error?.message || "Something went wrong. Please try again.");
}

export async function getJobMatches(jobId: string, limit = MATCHES_LIMIT): Promise<MatchedCandidate[]> {
  const { data, error } = await supabase.rpc("employer_job_matches", { _job_id: jobId, _limit: limit });
  if (error) raise(error);
  return z.array(candidateSchema).parse(data ?? []);
}

export async function canSearchCandidates(): Promise<boolean> {
  const { data, error } = await supabase.rpc("can_search_candidates");
  if (error) raise(error);
  return data === true;
}

export async function canContactCandidates(): Promise<boolean> {
  const { data, error } = await supabase.rpc("can_contact_candidates");
  if (error) raise(error);
  return data === true;
}

/** Contact action for a search result: applicants/invitees can always be messaged. */
export function searchContactAction(c: { applied?: boolean | null; invited?: boolean | null }, canContact: boolean, invitedNow = false): "message" | "unavailable" {
  return canContact || c.applied || c.invited || invitedNow ? "message" : "unavailable";
}

export interface CandidateSearchFilters {
  q?: string | undefined;
  marketSlug?: string | undefined;
  categorySlug?: string | undefined;
  minYears?: number | undefined;
  offset?: number | undefined;
}

export async function searchCandidates(f: CandidateSearchFilters): Promise<{ rows: MatchedCandidate[]; total: number }> {
  const { data, error } = await supabase.rpc("employer_search_candidates", {
    ...(f.q ? { _q: f.q } : {}),
    ...(f.marketSlug ? { _market_slug: f.marketSlug } : {}),
    ...(f.categorySlug ? { _category_slug: f.categorySlug } : {}),
    ...(f.minYears ? { _min_years: f.minYears } : {}),
    _limit: SEARCH_PAGE_SIZE,
    _offset: f.offset ?? 0,
  });
  if (error) raise(error);
  const rows = z.array(searchRowSchema).parse(data ?? []);
  const total = rows.reduce((max, r) => Math.max(max, r.total ?? 0), 0);
  return { rows, total };
}

const companyName = z.union([z.string(), z.object({ name: z.string() }), z.null()]).transform((v) => typeof v === "string" ? v : v?.name ?? "Employer");

/** One seeker match row from seeker_job_matches. Tiers, never numeric scores; server order is kept. */
export const seekerMatchSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  company: companyName,
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  market_slug: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  work_arrangement: z.string().nullable().optional(),
  employment_type: z.string().nullable().optional(),
  post_type: z.enum(["free", "standard", "featured", "plan", "trial"]).default("free"),
  published_at: z.string().nullable().optional(),
  salary_min: z.number().nullable().default(null),
  salary_max: z.number().nullable().default(null),
  salary_period: z.enum(["hour", "day", "week", "month", "year"]).nullable().default(null),
  hide_salary: z.boolean().optional().default(false),
  tier: z.enum(["strong", "good", "potential"]).nullable().optional(),
  reasons: z.array(z.string()).optional().default([]),
  saved: z.boolean().optional().default(false),
});
export type SeekerJobMatch = z.infer<typeof seekerMatchSchema>;

export async function getSeekerJobMatches(limit = SEEKER_MATCHES_LIMIT): Promise<SeekerJobMatch[]> {
  const { data, error } = await supabase.rpc("seeker_job_matches", { _limit: limit });
  if (error) raise(error);
  return z.array(seekerMatchSchema).parse(data ?? []);
}

/** Request body for the candidate-search edge function. */
export function aiSearchBody(f: CandidateSearchFilters & { q: string }) {
  return {
    q: f.q,
    market_slug: f.marketSlug ?? null,
    category_slug: f.categorySlug ?? null,
    min_years: f.minYears ?? null,
    limit: SEARCH_PAGE_SIZE,
    offset: f.offset ?? 0,
  };
}

/** Best-effort message from a functions.invoke failure (reads the response body when present). */
export async function aiSearchErrorMessage(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response } | null)?.context;
  if (ctx) {
    try {
      const body = (await ctx.clone().json()) as { message?: string; error?: string };
      if (body.message || body.error) return body.message ?? body.error ?? "Search couldn't run. Please try again.";
    } catch {
      /* fall through */
    }
  }
  const msg = (error as { message?: string } | null)?.message;
  return msg && msg !== "Edge Function returned a non-2xx status code" ? msg : "Search couldn't run. Please try again.";
}

/** Plain-words AI candidate search; rows carry the same candidate fields plus reasons. */
export async function aiCandidateSearch(f: CandidateSearchFilters & { q: string }): Promise<{ rows: MatchedCandidate[]; total: number }> {
  const { data, error } = await supabase.functions.invoke("candidate-search", { body: aiSearchBody(f) });
  if (error) throw new Error(await aiSearchErrorMessage(error));
  const parsed = z.object({ ok: z.boolean().optional(), total: z.number().optional(), rows: z.array(searchRowSchema).optional().default([]) }).parse(data ?? {});
  return { rows: parsed.rows, total: parsed.total ?? parsed.rows.length };
}

export async function inviteCandidate(jobId: string, candidateId: string, message: string): Promise<string> {
  const trimmed = message.trim().slice(0, INVITE_MESSAGE_MAX);
  const { data, error } = await supabase.rpc("invite_candidate", {
    _job_id: jobId,
    _candidate_id: candidateId,
    ...(trimmed ? { _message: trimmed } : {}),
  });
  if (error) raise(error);
  return String(data);
}

export async function getMyJobInvites(): Promise<JobInvite[]> {
  const { data, error } = await supabase.rpc("my_job_invites");
  if (error) raise(error);
  return z.array(inviteSchema).parse(data ?? []);
}

export async function declineJobInvite(inviteId: string): Promise<void> {
  const { error } = await supabase.rpc("decline_job_invite", { _invite_id: inviteId });
  if (error) raise(error);
}

export const newInviteCount = (invites: readonly JobInvite[]) => invites.filter((i) => i.status === "sent").length;

export const jobMatchesQuery = (userId: string, jobId: string) =>
  queryOptions({ queryKey: ["employer", "job-matches", userId, jobId], queryFn: () => getJobMatches(jobId), staleTime: 60_000 });

export const canSearchQuery = (userId: string) =>
  queryOptions({ queryKey: ["employer", "can-search-candidates", userId], queryFn: canSearchCandidates, staleTime: 300_000 });

export const canContactQuery = (userId: string) =>
  queryOptions({ queryKey: ["employer", "can-contact-candidates", userId], queryFn: canContactCandidates, staleTime: 300_000 });

export const candidateSearchQuery = (userId: string, f: CandidateSearchFilters) =>
  queryOptions({ queryKey: ["employer", "candidate-search", userId, f.q ?? "", f.marketSlug ?? "", f.categorySlug ?? "", f.minYears ?? 0, f.offset ?? 0], queryFn: () => searchCandidates(f) });

const cardExtrasSchema = z.object({
  candidate_id: z.string(),
  recently_active: z.boolean().optional().default(false),
  education_level: z.string().nullable().optional(),
});
export type CandidateCardExtras = z.infer<typeof cardExtrasSchema>;

/** One batched read of per-card extras (Active badge, education) for the visible candidates. */
export async function getCandidateCardExtras(ids: string[]): Promise<CandidateCardExtras[]> {
  if (!ids.length) return [];
  const { data, error } = await supabase.rpc("candidate_card_extras", { _ids: ids });
  if (error) raise(error);
  return z.array(cardExtrasSchema).parse(data ?? []);
}

export const candidateCardExtrasQuery = (userId: string, ids: string[]) =>
  queryOptions({ queryKey: ["employer", "candidate-extras", userId, [...ids].sort().join(",")], queryFn: () => getCandidateCardExtras(ids), staleTime: 60_000, enabled: ids.length > 0 });

export const extrasByCandidate = (rows: CandidateCardExtras[] | undefined) => new Map((rows ?? []).map((r) => [r.candidate_id, r]));

export const myInvitesQuery = (userId: string) =>
  queryOptions({ queryKey: ["candidate", "invites", userId], queryFn: getMyJobInvites, staleTime: 60_000 });

export const seekerMatchesQuery = (userId: string) =>
  queryOptions({ queryKey: ["candidate", "job-matches", userId], queryFn: () => getSeekerJobMatches(), staleTime: 60_000 });

/** One entry point: plain-words queries (2+ chars) use the AI search function, empty box uses the browse RPC. */
export const candidateFindQuery = (userId: string, f: CandidateSearchFilters) =>
  queryOptions({
    queryKey: ["employer", "candidate-find", userId, f.q ?? "", f.marketSlug ?? "", f.categorySlug ?? "", f.minYears ?? 0, f.offset ?? 0],
    queryFn: () => (f.q && f.q.length >= AI_SEARCH_MIN_CHARS ? aiCandidateSearch({ ...f, q: f.q }) : searchCandidates(f)),
  });

/** Dashboard "Matches" number in one call (distinct job seekers across live jobs). */
export const matchSummaryQuery = (userId: string) =>
  queryOptions({
    queryKey: ["employer", "match-summary", userId],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("employer_match_summary");
      if (error) throw new Error(error.message);
      const d = (data ?? {}) as { total_distinct?: number; jobs?: { job_id: string; matches: number }[] };
      return { total_distinct: Number(d.total_distinct ?? 0), jobs: d.jobs ?? [] };
    },
  });
