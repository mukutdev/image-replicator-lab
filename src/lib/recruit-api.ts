import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/db/errors";
import { aiSearchErrorMessage } from "@/lib/matching";
import { employerJobState } from "@/lib/job-status";

/** AI Recruit — real backend via the recruit-ai edge function and recruit_* RPCs. No mock data. */

export const RECRUIT_REQUEST_MAX = 500;
export const RECRUIT_MESSAGE_MAX = 450;
export const RECRUIT_MAX_SELECTED = 25;
export const RECRUIT_MAX_SKILLS = 6;

const tierSchema = z.enum(["strong", "good", "potential"]);
export type RecruitTier = z.infer<typeof tierSchema>;

export const recruitCriteriaSchema = z.object({
  role: z.string().nullable().optional(),
  min_years: z.number().nullable().optional(),
  skills: z.array(z.string()).optional().default([]),
  location: z.string().nullable().optional(),
  availability: z.string().nullable().optional(),
  pay: z.string().nullable().optional(),
});
export type RecruitCriteria = z.infer<typeof recruitCriteriaSchema>;

const aiResponseSchema = z.object({
  ok: z.boolean(),
  criteria: recruitCriteriaSchema.optional(),
  removed: z.array(z.string()).optional().default([]),
  message: z.string().optional().default(""),
});

export interface RecruitAiResult {
  criteria: RecruitCriteria;
  removed: string[];
  message: string;
}

/** Fallback message when the AI read fails — still lets the employer continue. */
export function defaultRecruitMessage(jobTitle: string, companyName: string) {
  return `Hi {first_name}, we're hiring a ${jobTitle} at ${companyName}. I think you could be a great fit. Tap View job & apply to see the details.`;
}

/** Preview with {first_name} replaced by a sample name. */
export function previewRecruitMessage(template: string, firstName = "Sarah") {
  return template.replace(/\{first_name\}/gi, firstName);
}

export async function recruitAi(jobId: string, request: string): Promise<RecruitAiResult> {
  const { data, error } = await supabase.functions.invoke("recruit-ai", { body: { job_id: jobId, request } });
  if (error) throw new Error(await aiSearchErrorMessage(error));
  const parsed = aiResponseSchema.parse(data ?? { ok: false });
  if (!parsed.ok) throw new Error(parsed.message || "Couldn't read that. Please try again.");
  return { criteria: parsed.criteria ?? { skills: [] }, removed: parsed.removed, message: parsed.message };
}

export const recruitCandidateSchema = z.object({
  candidate_id: z.string(),
  display_name: z.string(),
  headline: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  years_experience: z.number().nullable().optional(),
  skills: z.array(z.string()).optional().default([]),
  recent_titles: z.array(z.string()).optional().default([]),
  tier: tierSchema.nullable().optional(),
  reasons: z.array(z.string()).optional().default([]),
  skill_hits: z.array(z.string()).optional().default([]),
  applied: z.boolean().optional().default(false),
  invited: z.boolean().optional().default(false),
  contacted: z.boolean().optional().default(false),
  can_contact: z.boolean().optional().default(false),
  can_see_full: z.boolean().optional().default(false),
});
export type RecruitCandidate = z.infer<typeof recruitCandidateSchema>;

export async function recruitCandidates(jobId: string, minYears: number | null, skills: string[]): Promise<RecruitCandidate[]> {
  const { data, error } = await supabase.rpc("recruit_candidates", {
    _job_id: jobId,
    ...(minYears != null ? { _min_years: minYears } : {}),
    ...(skills.length ? { _skills: skills } : {}),
  });
  if (error) throw new Error(error.message || "Couldn't load candidates. Please try again.");
  return z.array(recruitCandidateSchema).parse(data ?? []);
}

const sendResultSchema = z.object({
  campaign_id: z.string().nullable(),
  sent: z.number(),
  skipped: z.array(z.object({ candidate_id: z.string(), reason: z.string() })).optional().default([]),
});
export type RecruitSendResult = z.infer<typeof sendResultSchema>;

export async function recruitSend(jobId: string, candidateIds: string[], message: string, request: string, criteria: RecruitCriteria): Promise<RecruitSendResult> {
  const { data, error } = await supabase.rpc("recruit_send", {
    _job_id: jobId,
    _candidate_ids: candidateIds.slice(0, RECRUIT_MAX_SELECTED),
    _message: message.trim().slice(0, RECRUIT_MESSAGE_MAX),
    _request: request.trim().slice(0, RECRUIT_REQUEST_MAX),
    _criteria: criteria,
  });
  if (error) throw new Error(error.message || "Couldn't send. Please try again.");
  return sendResultSchema.parse(data ?? {});
}

export const recruitCampaignSchema = z.object({
  campaign_id: z.string(),
  job_id: z.string(),
  job_title: z.string(),
  job_status: z.string(),
  request: z.string().nullable().optional(),
  criteria: z.unknown().optional(),
  message: z.string().nullable().optional(),
  created_at: z.string(),
  contacted: z.number(),
  replied: z.number(),
  applied: z.number(),
  interview: z.number(),
  hired: z.number(),
  not_interested: z.number(),
});
export type RecruitCampaign = z.infer<typeof recruitCampaignSchema>;

export async function recruitCampaignsList(jobId: string | null): Promise<RecruitCampaign[]> {
  const { data, error } = await supabase.rpc("recruit_campaigns_list", jobId ? { _job_id: jobId } : {});
  if (error) throw new Error(error.message || "Couldn't load outreach. Please try again.");
  return z.array(recruitCampaignSchema).parse(data ?? []);
}

export const RECRUIT_STAGE_LABELS = {
  contacted: "Contacted",
  replied: "Replied",
  applied: "Applied",
  interview: "Interview",
  hired: "Hired",
  not_interested: "Not interested",
} as const;

export const recruitContactSchema = z.object({
  contact_id: z.string(),
  candidate_id: z.string(),
  display_name: z.string(),
  headline: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  tier: tierSchema.nullable().optional(),
  stage: z.enum(["contacted", "replied", "applied", "interview", "hired", "not_interested"]),
  application_id: z.string().nullable().optional(),
  conversation_id: z.string().nullable().optional(),
  contacted_at: z.string().nullable().optional(),
  last_reply_at: z.string().nullable().optional(),
});
export type RecruitContact = z.infer<typeof recruitContactSchema>;

export async function recruitCampaignContacts(campaignId: string): Promise<RecruitContact[]> {
  const { data, error } = await supabase.rpc("recruit_campaign_contacts", { _campaign_id: campaignId });
  if (error) throw new Error(error.message || "Couldn't load this outreach. Please try again.");
  return z.array(recruitContactSchema).parse(data ?? []);
}

const liveJobSchema = z.object({
  id: z.string(),
  title: z.string(),
  post_type: z.string(),
  created_at: z.string(),
  expires_at: z.string().nullable().optional(),
});
export type RecruitLiveJob = z.infer<typeof liveJobSchema>;

/** Live jobs explicitly scoped to the employer's company; active jobs are publicly readable. */
export async function myLiveJobs(companyId: string): Promise<RecruitLiveJob[]> {
  const rows = unwrap(
    await supabase.from("jobs").select("id, title, post_type, created_at, expires_at").eq("company_id", companyId).eq("status", "active").eq("is_demo", false).order("created_at", { ascending: false }),
  );
  return z.array(liveJobSchema).parse(rows).filter(job => employerJobState({ status: "active", expires_at: job.expires_at }) === "live");
}

/** Ignore unknown URL job IDs, retaining the default first company job. */
export function selectRecruitJob(jobs: readonly RecruitLiveJob[], requestedId: string | undefined) {
  return jobs.find(job => job.id === requestedId) ?? jobs[0];
}

/** Toggle a candidate in the selection. Returns null when the cap is reached and nothing changed. */
export function toggleRecruitSelection(selected: readonly string[], id: string, max = RECRUIT_MAX_SELECTED): string[] | null {
  if (selected.includes(id)) return selected.filter((s) => s !== id);
  if (selected.length >= max) return null;
  return [...selected, id];
}

/** "Select all Strong" — only contactable strong candidates, capped. */
export function selectStrongCandidates(candidates: readonly Pick<RecruitCandidate, "candidate_id" | "tier" | "can_contact">[], max = RECRUIT_MAX_SELECTED): string[] {
  return candidates.filter((c) => c.tier === "strong" && c.can_contact).slice(0, max).map((c) => c.candidate_id);
}

export function recruitTierCounts(list: readonly Pick<RecruitCandidate, "tier">[]) {
  return {
    total: list.length,
    strong: list.filter((c) => c.tier === "strong").length,
    good: list.filter((c) => c.tier === "good").length,
    potential: list.filter((c) => c.tier === "potential").length,
  };
}

export const liveJobsQuery = (userId: string, companyId: string) =>
  queryOptions({ queryKey: ["employer", "recruit", "live-jobs", userId, companyId], queryFn: () => myLiveJobs(companyId), staleTime: 60_000 });

export const recruitCandidatesQuery = (userId: string, jobId: string, minYears: number | null, skills: string[]) =>
  queryOptions({
    queryKey: ["employer", "recruit", "candidates", userId, jobId, minYears ?? 0, [...skills].sort().join(",")],
    queryFn: () => recruitCandidates(jobId, minYears, skills),
    staleTime: 60_000,
  });

export const recruitCampaignsQuery = (userId: string, jobId: string | null) =>
  queryOptions({ queryKey: ["employer", "recruit", "campaigns", userId, jobId ?? "all"], queryFn: () => recruitCampaignsList(jobId), staleTime: 30_000 });

export const recruitContactsQuery = (userId: string, campaignId: string) =>
  queryOptions({ queryKey: ["employer", "recruit", "contacts", userId, campaignId], queryFn: () => recruitCampaignContacts(campaignId), staleTime: 30_000 });
