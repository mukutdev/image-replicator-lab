/** Homepage headline words, in order. The first is the server-rendered h1 text; the list loops back to it. */
export const HERO_WORDS = ["Easier.", "Faster.", "Smarter.", "Organized.", "Simpler.", "Better.", "Geshmak."] as const;
/** Seconds each word stays before the next (must match .hero-rotator-word in styles.css: 2.2s slots, 15.4s loop). */
export const HERO_WORD_SECONDS = 2.2;

/** Shared "For employers" list (homepage block and /employers). */
export const EMPLOYER_POINTS = [
  "Post jobs and review real applications in one place.",
  "Matches ranked Strong / Good / Potential — with the reason why.",
  "AI writes your job post for you, from a few bullet points (even messy notes).",
  "Active in NY & NJ communities now, expanding.",
  "AI voice & video prescreening — candidates screened before you ever get on a call.",
  "Every paid job featured in our WhatsApp network and weekly email blast.",
] as const;

export const EMPLOYER_SPECIAL = "Something special: 10% of proceeds goes to TorahAnytime.";

/** A candidate match is always a tier plus a reason, never a percentage. */
export const MATCH_TIERS = ["Strong Match", "Good Match", "Potential Match"] as const;
export type MatchTierLabel = (typeof MATCH_TIERS)[number];
export function matchLabel(tier: "strong" | "good" | "potential"): MatchTierLabel {
  return tier === "strong" ? "Strong Match" : tier === "good" ? "Good Match" : "Potential Match";
}

/** Hero paragraph under the rotating headline (Aron, Dec 1: no subhead, exactly this text). */
export const HERO_TEXT = "Find local jobs or hire across your community. New jobs sent daily by email alerts and WhatsApp. Explore jobs matched to your profile in a click, anytime.";
/** Hero picture badges (real text, so they can be edited without a new image). */
export const HERO_BADGES = { seekers: { value: "20,000+", label: "job seekers on WhatsApp" }, speed: { value: "10X", label: "faster hiring" } } as const;
/** Small checkmark badges under the hero picture (never over the person). */
export const HERO_CHECKS = ["Resume Matching", "Strong Match", "Screening Completed"] as const;

/** Platform disclaimer (Aron, Dec 1): site footer and the footer of every email (copy in the notify / weekly-email / team-invite-email edge functions). */
export const PLATFORM_DISCLAIMER = "JobsAnytime is a job platform, not an employment agency or recruiting firm. We provide the tools and the distribution \u2014 employers make their own hiring decisions, and we don't guarantee that a position will be filled or a candidate hired.";
