import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { paymentErrorMessage, PaymentsError } from "@/lib/payments";

/** Server error text is written for users; pass it through unchanged. */
async function rpc(name: string, args?: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await (supabase.rpc as unknown as (n: string, a?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(name, args);
  if (error) throw new Error(error.message);
  const d = data as { ok?: boolean; message?: string; error?: string } | null;
  if (d && typeof d === "object" && d.ok === false) throw new Error(d.message ?? d.error ?? "Something went wrong. Please try again.");
  return data;
}

const n = z.number();
const nn = z.number().nullable();
const features = z.array(z.string()).nullable().transform((v) => v ?? []);
export const planOfferSchema = z.object({
  key: z.string(), label: z.string(), price_cents: n, max_active_posts: nn.optional().transform((v) => v ?? null),
  interviews_included: n.default(0), voice_free: z.boolean().default(false), whatsapp_jobs_per_day: nn.optional().transform((v) => v ?? null),
  candidate_search: z.boolean().default(false), features: features.default([]),
  trial_days: z.number().default(0), verified_only: z.boolean().default(false),
});
export type PlanOffer = z.infer<typeof planOfferSchema>;
export const packOfferSchema = z.object({ key: z.string(), label: z.string(), price_cents: n, quantity: n });
export type PackOffer = z.infer<typeof packOfferSchema>;

export const planStatus = z.enum(["active", "trialing", "past_due", "unpaid"]).or(z.string());
export const currentPlanSchema = z.object({
  key: z.string(), label: z.string(), status: planStatus, price_cents: n,
  current_period_start: z.string().nullable().default(null), current_period_end: z.string().nullable().default(null),
  cancel_at_period_end: z.boolean().default(false), test_mode: z.boolean().default(false), given: z.boolean().default(false) /* Dec 24: plan given by JobsAnytime (no card, never renews) */,
  max_active_posts: nn.default(null), active_posts: n.default(0), interviews_included: n.default(0), interviews_used: n.default(0),
  voice_free: z.boolean().default(false), whatsapp_jobs_per_day: nn.default(null), candidate_search: z.boolean().default(false),
  features: features.default([]), can_post: z.string().default("ok"),
  /** Premium: Featured posts included per billing period, and how many are left now (B1). */
  featured_per_period: n.default(0), featured_left: n.default(0),
});
export type CurrentPlan = z.infer<typeof currentPlanSchema>;
export const packHistorySchema = z.object({
  id: z.string(), created_at: z.string(), kind: z.string(), delta: n, note: z.string().nullable().default(null),
  job_id: z.string().nullable().default(null), job_title: z.string().nullable().default(null),
  stripe_session_id: z.string().nullable().default(null), balance_after: nn.default(null),
});
export type PackHistoryRow = z.infer<typeof packHistorySchema>;
export const employerPlanSchema = z.object({
  company_id: z.string().nullable().default(null),
  plan: currentPlanSchema.nullable().default(null),
  last_plan: z.object({ key: z.string(), label: z.string(), status: z.string(), ended_at: z.string().nullable() }).nullable().default(null),
  pack_credits: n.default(0),
  pack_history: z.array(packHistorySchema).nullable().transform((v) => v ?? []).default([]),
  offers: z.object({ plans: z.array(planOfferSchema).default([]), pack: packOfferSchema.nullable().default(null), packs: z.array(packOfferSchema).default([]) }).default({ plans: [], pack: null, packs: [] }),
  can_buy_plan: z.boolean().default(true),
});
export type EmployerPlan = z.infer<typeof employerPlanSchema>;

export async function getEmployerPlan(): Promise<EmployerPlan> { return employerPlanSchema.parse(await rpc("employer_plan")); }
export const employerPlanQuery = (userId: string) => queryOptions({ queryKey: ["employer", "plan", userId], queryFn: getEmployerPlan });

export const postingOptionsSchema = z.object({
  job_paid: z.boolean().default(false),
  free: z.object({ allowed: z.boolean(), reason: z.string().nullable().default(null) }),
  standard_cents: n, featured_cents: n,
  /** Bomb package price for this company; null when the Bomb price row is missing/off. */
  bomb_cents: nn.optional().transform((v) => v ?? null),
  pack: z.object({ credits: n.default(0), offer: packOfferSchema.nullable().default(null), offers: z.array(packOfferSchema).default([]) }),
  plan: z.object({ key: z.string(), label: z.string(), status: z.string(), can_post: z.union([z.boolean(), z.string()]), reason: z.string().nullable().default(null), active_posts: n.default(0), max_active_posts: nn.default(null), featured_per_period: n.default(0), featured_left: n.default(0) }).nullable().default(null),
});
export type PostingOptions = z.infer<typeof postingOptionsSchema>;
export async function postingOptions(jobId?: string): Promise<PostingOptions> {
  return postingOptionsSchema.parse(await rpc("employer_posting_options", jobId ? { _job_id: jobId } : {}));
}
export const postingOptionsQuery = (userId: string, jobId?: string) => queryOptions({ queryKey: ["employer", "posting-options", userId, jobId ?? null], queryFn: () => postingOptions(jobId) });
/** can_post may arrive as boolean or 'ok'|'limit'|'payment_issue'. */
export const planUsable = (p: PostingOptions["plan"]) => !!p && (p.can_post === true || p.can_post === "ok");

export async function submitWithPack(jobId: string) { return rpc("employer_submit_with_pack", { _job_id: jobId }) as Promise<{ ok: boolean; job_id: string; pack_credits: number }>; }
export async function submitWithPlan(jobId: string) { return rpc("employer_submit_with_plan", { _job_id: jobId }) as Promise<{ ok: boolean; job_id: string }>; }
/** Featured post from the plan's monthly Featured allowance (B1). */
export async function submitWithPlanFeatured(jobId: string) { return rpc("employer_submit_with_plan_featured", { _job_id: jobId }) as Promise<{ ok: boolean; job_id: string; featured_left: number }>; }

type InvokeFn = (body: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
const defaultInvoke: InvokeFn = (body) => supabase.functions.invoke("payments", { body });
/** Stripe return paths must stay inside the employer area. */
export function safeReturnPath(path: string | undefined, fallback = "/employer/billing") {
  return path && path.startsWith("/employer/") ? path : fallback;
}
async function call(body: Record<string, unknown>, invoke: InvokeFn = defaultInvoke) {
  const { data, error } = await invoke({ ...body, origin: window.location.origin });
  if (error) throw new PaymentsError(await paymentErrorMessage(error));
  const d = data as { ok?: boolean; error?: string; message?: string; url?: string; needs_verification?: boolean; trial_days?: number } | null;
  if (d?.needs_verification) return d;
  if (d?.ok === false) throw new PaymentsError(d.message ?? d.error ?? "Something went wrong. Please try again.");
  return d;
}
async function redirectUrl(body: Record<string, unknown>, invoke?: InvokeFn) {
  const d = await call(body, invoke);
  if (!d?.url) throw new PaymentsError("Payment couldn't be started. Please try again.");
  return d.url;
}
/** pack = price_settings key (pack_3, pack_5, …); no key = the server's first pack. */
export const startPackCheckout = (returnPath?: string, invoke?: InvokeFn, pack?: string) => redirectUrl({ action: "create_pack_checkout", return_path: safeReturnPath(returnPath), ...(pack ? { pack } : {}) }, invoke);
export class AgencyVerificationRequired extends Error { constructor() { super("Request agency verification to start this plan."); } }
export const createPlanCheckout = (plan: string, returnPath?: string, invoke?: InvokeFn) => call({ action: "create_plan_checkout", plan, agree: true, return_path: safeReturnPath(returnPath) }, invoke);
export async function startPlanCheckout(plan: string, returnPath?: string, invoke?: InvokeFn) {
  const result = await createPlanCheckout(plan, returnPath, invoke);
  if (result?.needs_verification) throw new AgencyVerificationRequired();
  if (!result?.url) throw new PaymentsError("Payment couldn't be started. Please try again.");
  return result.url;
}
export const openBillingPortal = (invoke?: InvokeFn) => redirectUrl({ action: "billing_portal", return_path: "/employer/billing" }, invoke);
export const cancelPlan = (invoke?: InvokeFn) => call({ action: "plan_cancel" }, invoke);
export const resumePlan = (invoke?: InvokeFn) => call({ action: "plan_resume" }, invoke);
export const syncPlan = (invoke?: InvokeFn) => call({ action: "plan_sync" }, invoke);

/* ---- presentation helpers ---- */
export const dollars = (cents: number) => `$${Number.isInteger(cents / 100) ? cents / 100 : (cents / 100).toFixed(2)}`;
/** Every pack the server offers (smallest first); falls back to the single first pack from older responses. */
export const packChoices = (offers: PackOffer[] | undefined, first: PackOffer | null | undefined): PackOffer[] => offers?.length ? offers : first ? [first] : [];
/** Benefit lines for one pack from live price_settings rows; blank/missing lists keep the fallback. */
export function packIncludes(rows: { key: string; includes?: string[] | null }[] | undefined, key: string | undefined, fallback: string[]): string[] {
  const list = (rows?.find((r) => r.key === key)?.includes ?? []).map((x) => x.trim()).filter(Boolean);
  return list.length ? list : fallback;
}
export const perPost = (o: PackOffer) => dollars(Math.round(o.price_cents / Math.max(1, o.quantity)));
export const postsLimit = (active: number, max: number | null) => max == null ? "Unlimited posts" : `${active} of ${max} active posts`;
export const planPostUse = (active: number, max: number | null) => `${max == null ? `${active} posts used` : `${active} of ${max} posts used`}, no charge`;
export const planProblem = (status: string) => status === "past_due" || status === "unpaid";
export const shortDate = (s: string | null | undefined) => s ? new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
export function planStatusLabel(p: Pick<CurrentPlan, "status" | "cancel_at_period_end" | "current_period_end">) {
  if (planProblem(p.status)) return "Payment problem";
  if (p.cancel_at_period_end) return `Ends ${shortDate(p.current_period_end)}`;
  if (p.status === "trialing") return `Free trial · first payment on ${shortDate(p.current_period_end)}`;
  return "Active";
}
export function packHistoryText(r: Pick<PackHistoryRow, "kind" | "note" | "job_title">, packLabel = "Pack posts") {
  if (r.kind === "purchase") return `Bought ${packLabel}`;
  if (r.kind === "used") return `Used on ${r.job_title ?? "a job"}`;
  return `Adjusted by support${r.note ? `: ${r.note}` : ""}`;
}
export const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`);
/** Dashboard summary: "{label} plan · {active} of {max} posts" and/or "{n} pack posts left"; empty when neither. */
export function dashboardPlanLine(d: Pick<EmployerPlan, "plan" | "pack_credits">): string {
  const parts: string[] = [];
  if (d.plan) parts.push(`${d.plan.label} plan · ${d.plan.max_active_posts == null ? "Unlimited posts" : `${d.plan.active_posts} of ${d.plan.max_active_posts} posts`}`);
  if (d.pack_credits > 0) parts.push(`${d.pack_credits} pack ${d.pack_credits === 1 ? "post" : "posts"} left`);
  return parts.join(" · ");
}
