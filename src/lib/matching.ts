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
  applied: z.boolean().optional().default(false),
  invited: z.boolean().optional().default(false),
  can_see_full: z.boolean().optional().default(false),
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

export const candidateSearchQuery = (userId: string, f: CandidateSearchFilters) =>
  queryOptions({ queryKey: ["employer", "candidate-search", userId, f.q ?? "", f.marketSlug ?? "", f.categorySlug ?? "", f.minYears ?? 0, f.offset ?? 0], queryFn: () => searchCandidates(f) });

export const myInvitesQuery = (userId: string) =>
  queryOptions({ queryKey: ["candidate", "invites", userId], queryFn: getMyJobInvites, staleTime: 60_000 });
