import { PRICING, postProduct, type PostTier } from "@/config/plans";

/** AI prescreening settings (admin edits a copy in memory). Prices and allowances live in config/plans.ts. */
export const PRESCREEN = {
  maxQuestions: 5,
  answerSeconds: 120,
  totalMinutes: 10,
  followUps: true,
  followUpsPerQuestion: 1,
  retakes: 1,
  retentionDays: 90,
};
export type PrescreenConfig = typeof PRESCREEN;

export type PrescreenMode = "off" | "written" | "ai";
export type MediaMode = "voice" | "video" | "choose";

/** Interviews included with a post (0 on free posts = written questions only). */
export const postAllowance = (t: PostTier) => postProduct(t).interviews;
/** Price of one interview past the allowance. */
export const overflowPrice = (media: "voice" | "video") => PRICING.overflow[media];

/** Inside the allowance: always. Past it: only while the job's spending limit covers one more overflow interview. */
export function canStartInterview(used: number, allowance: number, overflowSpent: number, limit: number | null, media: "voice" | "video") {
  if (used < allowance) return true;
  if (allowance === 0) return false;
  return limit == null || overflowSpent + overflowPrice(media) <= limit;
}

/** Screening limits per job, from current plan/price settings (monthly numbers come from the plans table). */
export function screeningLimitLines(pricing: Pick<typeof PRICING, "posts" | "monthly">): string[] {
  return [
    "Free posts: screening not included.",
    ...([pricing.posts.standard, pricing.posts.featured].map(p => `${p.name}: up to ${p.interviews} screened candidates per job.`)),
    ...pricing.monthly.map((m) => `${m.name}: up to ${m.interviews} screened candidates per job.`),
  ];
}
