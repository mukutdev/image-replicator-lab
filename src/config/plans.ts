/**
 * The ONLY source of JobsAnytime prices (mock — no real payments).
 * Same prices for companies and recruiting agencies.
 */

export const PERIOD_DAYS = 30;

/** One-time job packs. Each purchase adds post credits (1 credit = one 30-day job post). */
export interface JobPack { id: string; posts: number; price: number }
export const JOB_PACKS: JobPack[] = [
  { id: "pack_1", posts: 1, price: 75 },
  { id: "pack_2", posts: 2, price: 125 },
  { id: "pack_5", posts: 5, price: 225 },
];

/** Flexible = month to month, no auto-renew. Auto = renews every month automatically. */
export type Billing = "flexible" | "auto";
export const BILLING_LABEL: Record<Billing, string> = { flexible: "Flexible", auto: "Auto-renew" };

export type MonthlyPlanId = "single_daily" | "recruiter";
export interface MonthlyPlan { id: MonthlyPlanId; name: string; postsPerDay: number; prices: Record<Billing, number> }
export const MONTHLY_PLANS: MonthlyPlan[] = [
  { id: "single_daily", name: "Single Job Daily", postsPerDay: 1, prices: { flexible: 325, auto: 299 } },
  { id: "recruiter", name: "Recruiter plan", postsPerDay: 2, prices: { flexible: 475, auto: 425 } },
];

/** What a product includes. Monthly plans unlock candidate search + contacting; packs don't. */
export const PACK_INCLUDES = ["30-day job posts", "AI-ranked applicants", "Credits never expire"];
export const MONTHLY_INCLUDES = ["New job posts every day", "AI-ranked applicants", "Search candidates", "Contact candidates directly"];

/** Optional add-on, never discounted. Placeholder price. */
export const FEATURED_BOOST = { label: "Feature this job", price: 29, days: 14 } as const;

/** Team seats per product (placeholder). */
export const SEATS = { pack: 2, single_daily: 3, recruiter: 10 } as const;

export const findPlan = (id: MonthlyPlanId) => MONTHLY_PLANS.find((p) => p.id === id)!;
export const findPack = (id: string) => JOB_PACKS.find((p) => p.id === id);
export const planPrice = (id: MonthlyPlanId, b: Billing) => findPlan(id).prices[b];
export const perPost = (p: JobPack) => Math.round((p.price / p.posts) * 100) / 100;
export const unlocksCandidateSearch = (product: "pack" | MonthlyPlanId) => product !== "pack";

export const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
export function addDays(d: Date, days: number) { const x = new Date(d); x.setDate(x.getDate() + days); return x; }
export const fmtDate = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function renewalTerms(b: Billing, price: number, renews: Date) {
  return b === "auto"
    ? `Renews automatically at ${money(price)} on ${fmtDate(renews)}. Cancel anytime before then.`
    : `Ends on ${fmtDate(renews)}. No auto-renew — renew yourself if you want another month.`;
}
