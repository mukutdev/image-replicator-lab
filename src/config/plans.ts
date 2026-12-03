/**
 * The ONLY source of JobsAnytime prices and limits. Values below are a loading fallback only:
 * live prices come from price_settings and plan limits/features from the public "plans" table.
 * Same prices for companies and recruiting agencies.
 */
import { useSyncExternalStore } from "react";
import { useQuery, queryOptions, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const PERIOD_DAYS = 30;

export type PostTier = "free" | "standard" | "featured";
export interface PostProduct {
  id: PostTier; name: string; price: number; days: number;
  /** Included voice/video prescreening interviews (0 = written questions only). */
  interviews: number;
  whatsappRounds: number;
  includes: string[];
}
export type MonthlyPlanId = "employer_monthly" | "recruiter_pro" | "recruiter_agency";
export interface MonthlyPlan {
  trialDays: number; verifiedOnly: boolean;
  id: MonthlyPlanId; name: string; price: number;
  /** null = unlimited active posts */
  maxActivePosts: number | null;
  /** WhatsApp distribution, jobs per day (null = on every post). */
  whatsappJobsPerDay: number | null;
  /** Screened candidates included per job (interviews_included in the plans table). */
  interviews: number;
  includes: string[];
}

export const PRICING = {
  posts: {
    free: {
      id: "free", name: "Free post", price: 0, days: 30, interviews: 0, whatsappRounds: 0,
      includes: ["30 days on the website", "Salary range required and shown", "Written screening questions", "Full resumes from applicants", "Matched candidates with reasons"],
    },
    standard: {
      id: "standard", name: "", price: 0, days: 30, interviews: 0, whatsappRounds: 1,
      includes: [],
    },
    featured: {
      id: "featured", name: "", price: 0, days: 30, interviews: 0, whatsappRounds: 2,
      includes: [],
    },
  } as Record<PostTier, PostProduct>,
  /** Matched resumes unlocked free on a free post. */
  freeUnlockedResumes: 5,
  /** One active free post per employer. */
  maxActiveFreePosts: 1,
  pack: { id: "pack_3", name: "", posts: 0, price: 0, usableOn: "standard" as PostTier, includes: [] as string[] },
  monthly: [
    {
      id: "employer_monthly", name: "", price: 0, maxActivePosts: null, whatsappJobsPerDay: null, interviews: 0,
      includes: [], trialDays: 0, verifiedOnly: false,
    },
    {
      id: "recruiter_pro", name: "", price: 0, maxActivePosts: null, whatsappJobsPerDay: null, interviews: 0,
      includes: [], trialDays: 0, verifiedOnly: false,
    },
    {
      id: "recruiter_agency", name: "", price: 0, maxActivePosts: null, whatsappJobsPerDay: null, interviews: 0,
      includes: [], trialDays: 0, verifiedOnly: false,
    },
  ] as MonthlyPlan[],
  /** Recruiter Pro: extra video interviews. */
  extraVideo: { price: 0, per: 5 },
  addOns: { featuredUpgradeLabel: "", featuredUpgrade: 0, extraWhatsAppRound: 0, offerBlast: 0, offerBlastFeatured: 0 },
  overflow: { voice: 0, video: 0 },
};
export type Pricing = typeof PRICING;

/* ---- live edits from Admin → Pricing ---- */
let version = 0;
const subs = new Set<() => void>();
export type PlanRow = { key: string; label?: string | null; max_active_posts: number | null; interviews_included: number; whatsapp_jobs_per_day: number | null; features: string[] | null; trial_days?: number; verified_only?: boolean };
/** Server plan limits and feature lists replace the fallback values. */
export function applyPlans(rows: PlanRow[]) {
  for (const r of rows) {
    const plan = PRICING.monthly.find(p => p.id === r.key);
    if (!plan) continue;
    if (r.label) plan.name = r.label;
    plan.maxActivePosts = r.max_active_posts;
    plan.interviews = r.interviews_included;
    plan.whatsappJobsPerDay = r.whatsapp_jobs_per_day;
    plan.includes = r.features ?? [];
    plan.trialDays = r.trial_days ?? 0;
    plan.verifiedOnly = r.verified_only ?? false;
  }
  version++; subs.forEach(f => f());
}
export function applyPrices(rows: { key: string; cents: number; label?: string; interviews_included?: number | null; quantity?: number | null }[]) {
  for (const { key, cents, quantity, label, interviews_included } of rows) {
    if (key === "pack_3" && typeof quantity === "number" && quantity > 0) PRICING.pack.posts = quantity;
    if (key === "post_standard" || key === "post_featured") {
      const post = PRICING.posts[key === "post_standard" ? "standard" : "featured"];
      if (label) post.name = label;
      post.interviews = interviews_included ?? 0;
    }
    if (key === "pack_3" && label) PRICING.pack.name = label;
    if (key === "addon_featured_upgrade" && label) PRICING.addOns.featuredUpgradeLabel = label;
    const price = cents / 100;
    if (!Number.isFinite(price) || price < 0) continue;
    if (key === "post_standard") PRICING.posts.standard.price = price;
    else if (key === "post_featured") PRICING.posts.featured.price = price;
    else if (key === "pack_3") PRICING.pack.price = price;
    else if (key === "addon_featured_upgrade") PRICING.addOns.featuredUpgrade = price;
    else if (key === "addon_whatsapp_round") PRICING.addOns.extraWhatsAppRound = price;
    else if (key === "offer_free_blast") PRICING.addOns.offerBlast = price;
    else if (key === "offer_free_blast_featured") PRICING.addOns.offerBlastFeatured = price;
    else if (key === "extra_video_5") PRICING.extraVideo.price = price;
    else if (key === "overage_voice") PRICING.overflow.voice = price;
    else if (key === "overage_video") PRICING.overflow.video = price;
    else { const plan = PRICING.monthly.find(p => p.id === key); if (plan) plan.price = price; }
  }
  version++; subs.forEach(f => f());
}
/** price_settings.includes (text[]) for paid posts and the pack; blank lists keep the fallback. */
export function applyIncludes(rows: { key: string; includes?: string[] | null }[]) {
  for (const { key, includes } of rows) {
    const list = (includes ?? []).map(x => x.trim()).filter(Boolean);

    if (key === "post_standard") PRICING.posts.standard.includes = list;
    else if (key === "post_featured") PRICING.posts.featured.includes = list;
    else if (key === "pack_3") PRICING.pack.includes = list;
  }
  version++; subs.forEach(f => f());
}
export const publicPricesQuery = () => queryOptions({ queryKey: ["public", "prices"], staleTime: 600_000, queryFn: async () => {
  const [{ data, error }, plans] = await Promise.all([
    supabase.from("price_settings").select("key,label,cents,kind,charged_at_checkout,note,sort_order,quantity,includes,interviews_included"),
    supabase.from("plans").select("key,label,max_active_posts,interviews_included,whatsapp_jobs_per_day,features,trial_days,verified_only"),
  ]);
  if (error) throw new Error(error.message);
  if (plans.error) throw new Error(plans.error.message);
  applyPrices(data ?? []);
  applyIncludes(data ?? []);
  if (!plans.error && plans.data) applyPlans(plans.data);
  return data ?? [];
} });
export async function loadPrices(queryClient: QueryClient) { await queryClient.fetchQuery(publicPricesQuery()); }
/** Loads live prices on pages that show them (10-minute cache); other pages never fetch them. */
export function usePricing() {
  useQuery(publicPricesQuery());
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version, () => version);
  return PRICING;
}

export const postProduct = (t: PostTier) => PRICING.posts[t];
export const findPlan = (id: MonthlyPlanId) => { const plan = PRICING.monthly.find(p => p.id === id); if (!plan) throw new Error("Plan not found"); return plan; };
export const planPrice = (id: MonthlyPlanId) => findPlan(id).price;
export const packPerPost = () => Math.round((PRICING.pack.price / PRICING.pack.posts) * 100) / 100;
/** Paid posts may hide the salary; free posts must show it. */
export const canHideSalary = (t: PostTier) => t !== "free";
/** Free posts: written questions only. */
export const allowsAiInterviews = (t: PostTier) => postProduct(t).interviews > 0;

export const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
export function addDays(d: Date, days: number) { const x = new Date(d); x.setDate(x.getDate() + days); return x; }
export const fmtDate = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
export const renewalTerms = (price: number, renews: Date) => `Renews at ${money(price)} on ${fmtDate(renews)}. Cancel anytime before then.`;
