/**
 * Central plans config (mock). Single place for add-on prices, renewal price and plan limits.
 * Placeholder values until real pricing is confirmed.
 */
export const ADDONS = {
  featuredJob: { label: "Feature this job", price: 29, days: 14 },
} as const;

/** Price to renew an expired posting for another 30 days. */
export const RENEW_PRICE = 69;

export interface PlanLimits { postings: number; profileViews: number; contacts: number; seats: number }

export const PLAN_LIMITS: Record<"Basic" | "Pro" | "Recruit", PlanLimits> = {
  Basic: { postings: 3, profileViews: 50, contacts: 10, seats: 3 },
  Pro: { postings: 10, profileViews: 300, contacts: 60, seats: 5 },
  Recruit: { postings: 30, profileViews: 1000, contacts: 250, seats: 15 },
};

/** Postings already used this period by the current employer (mock). */
export const POSTINGS_USED = 2;
