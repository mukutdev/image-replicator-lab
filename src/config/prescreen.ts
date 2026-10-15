/** AI prescreening settings — the single source for prices and limits (admin edits a copy in memory). */
export const PRESCREEN = {
  voicePrice: 0.5, // $ per voice interview (per 10 min)
  videoPrice: 1, // $ per video interview (per 10 min)
  maxQuestions: 5,
  answerSeconds: 120,
  totalMinutes: 10,
  followUps: true,
  followUpsPerQuestion: 1,
  retakes: 1,
  topUps: [10, 25, 50],
  retentionDays: 90,
};
export type PrescreenConfig = typeof PRESCREEN;

export type PrescreenMode = "off" | "written" | "ai";
export type MediaMode = "voice" | "video" | "choose";

/** Cost of one interview in dollars, billed per started 10-minute block. */
export function interviewCost(media: "voice" | "video", minutes: number, cfg: PrescreenConfig = PRESCREEN) {
  const blocks = Math.max(1, Math.ceil(minutes / 10));
  return blocks * (media === "voice" ? cfg.voicePrice : cfg.videoPrice);
}

/** New interviews pause when credits can't cover one, or the job's spending limit would be passed. */
export function canStartInterview(balance: number, spentOnJob: number, limit: number | null, media: "voice" | "video", cfg: PrescreenConfig = PRESCREEN) {
  const cost = interviewCost(media, cfg.totalMinutes, cfg);
  if (balance < cost) return false;
  if (limit != null && spentOnJob + cost > limit) return false;
  return true;
}
