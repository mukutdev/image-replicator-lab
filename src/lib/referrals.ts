import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

async function rpc(name: string, args?: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await (supabase.rpc as unknown as (name: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(name, args);
  if (error) throw new Error(error.message);
  const result = data as { ok?: boolean; message?: string; error?: string } | null;
  if (result?.ok === false) throw new Error(result.message ?? result.error ?? "Please try again.");
  return data;
}
const settingsSchema = z.object({ enabled: z.boolean(), min_bonus: z.number().nonnegative(), fee_pct: z.number().min(0).max(100).default(15), hold_days: z.number().default(30) });
export const getReferralSettings = async () => settingsSchema.parse(await rpc("referral_settings"));
export const referralSettingsQuery = () => queryOptions({ queryKey: ["public", "referral-settings"], queryFn: getReferralSettings, staleTime: 60_000 });
const linkSchema = z.object({ code: z.string(), job_id: z.string(), job_slug: z.string(), referral_bonus: z.number() });
export const getReferralLink = async (id: string) => z.array(linkSchema).parse(await rpc("get_referral_link", { _job_id: z.string().uuid().parse(id) }))[0];
const state = z.enum(["not_due", "due", "held", "paid", "refunded", "voided"]);
const nullableText = z.string().nullable();
const referralSchema = z.object({ application_id: z.string(), job_id: z.string(), job_title: z.string(), job_slug: z.string(), company_name: z.string(), candidate_name: nullableText, status: z.enum(["applied", "interview", "hired", "not_hired", "voided"]), bonus: z.number(), payout_state: state, due_at: nullableText, paid_on: nullableText, applied_at: z.string() });
const mineSchema = z.object({ totals: z.object({ total_earned: z.number(), total_paid: z.number(), total_due: z.number(), referrals: z.number() }), items: z.array(referralSchema) });
export const myReferralsQuery = (user: string) => queryOptions({ queryKey: ["referrals", user, "mine"], queryFn: async () => mineSchema.parse(await rpc("my_referrals")) });
const savedLinkSchema = linkSchema.omit({ job_id: true }).extend({ job_id: z.string(), job_title: z.string(), job_open: z.boolean(), referrals: z.number(), created_at: z.string(), clicks: z.number().default(0), hires: z.number().default(0) });
export const myReferralLinksQuery = (user: string) => queryOptions({ queryKey: ["referrals", user, "links"], queryFn: async () => z.array(savedLinkSchema).parse(await rpc("my_referral_links")) });
const payoutSchema = z.object({ application_id: z.string(), job_id: z.string(), job_title: z.string(), candidate_name: nullableText, referrer_name: nullableText, referrer_email: nullableText, bonus: z.number(), payout_state: state, status: z.string(), due_at: nullableText, paid_on: nullableText, flagged: z.boolean(), applied_at: z.string() });
const adminPayoutSchema = payoutSchema.extend({ company_id: z.string(), company_name: z.string(), referrer_id: z.string(), flag_reason: nullableText, voided_at: nullableText });
export type ReferralPayout = z.infer<typeof payoutSchema>;
export type AdminReferralPayout = z.infer<typeof adminPayoutSchema>;
export const employerReferralQuery = (user: string) => queryOptions({ queryKey: ["employer", "referrals", user], queryFn: async () => z.array(payoutSchema).parse(await rpc("employer_referral_payouts")) });
export const adminReferralQuery = (user: string, filter: string | null, flagged: boolean) => queryOptions({ queryKey: ["admin", "referrals", user, filter, flagged], queryFn: async () => z.array(adminPayoutSchema).parse(await rpc("admin_referral_payouts", { _state: filter, _flagged_only: flagged })) });
const okSchema = z.object({ ok: z.literal(true) });
export const markReferralPaid = async (id: string, date: string) => okSchema.extend({ paid_on: z.string() }).parse(await rpc("mark_referral_paid", { _application_id: id, _paid_on: date }));
export const flagReferral = async (id: string, reason: string) => okSchema.parse(await rpc("flag_referral", { _application_id: id, _reason: z.string().trim().min(3).max(500).parse(reason) }));
export const voidReferral = async (id: string, reason: string) => okSchema.parse(await rpc("admin_void_referral", { _application_id: id, _reason: z.string().trim().min(3).max(500).parse(reason) }));
export const clearReferralFlag = async (id: string) => okSchema.parse(await rpc("admin_clear_referral_flag", { _application_id: id }));
export const setReferralSettings = async (enabled: boolean, minimum: number) => settingsSchema.parse(await rpc("admin_set_referral_settings", { _enabled: enabled, _min_bonus: z.number().nonnegative().parse(minimum) }));
/* C32: bonuses are paid THROUGH JobsAnytime. Employer pays (Stripe) when the hire is made -> 30-day hold -> JobsAnytime pays the referrer
   their share (85%) by hand and marks it paid, or refunds the employer if the hire left within 30 days. */
const holdSchema = z.object({ application_id: z.string(), charged_at: z.string().nullable(), hold_until: z.string().nullable(), refunded_at: z.string().nullable(), referrer_share: z.number(), fee: z.number() });
export type ReferralHold = z.infer<typeof holdSchema>;
export const referralHoldQuery = (user: string, ids: string[]) => queryOptions({
  queryKey: ["referrals", user, "hold", ids.join(",")],
  queryFn: async () => new Map(z.array(holdSchema).parse(await rpc("referral_hold_info", { _ids: ids })).map((h) => [h.application_id, h])),
  enabled: ids.length > 0,
});
async function payments(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("payments", { body });
  const d = data as { url?: string; ok?: boolean; error?: string } | null;
  if (d?.error) throw new Error(d.error);
  if (error) {
    let msg = "Please try again.";
    try { const ctx = (error as { context?: Response }).context; const j = ctx ? await ctx.json() : null; if (j?.error) msg = j.error; } catch { /* keep default */ }
    throw new Error(msg);
  }
  return d ?? {};
}
/** Employer: pay a due bonus to JobsAnytime; returns the Stripe URL. */
export async function startReferralCheckout(applicationId: string, origin: string): Promise<string> {
  const d = await payments({ action: "create_referral_checkout", application_id: applicationId, origin, return_path: "/employer/referrals" });
  if (!d.url) throw new Error("Payment couldn't be started. Please try again.");
  return d.url;
}
/** Admin: refund a held bonus to the employer (hire left within 30 days). */
export async function refundReferral(applicationId: string) {
  await payments({ action: "admin_refund_referral", application_id: applicationId });
  return { ok: true as const };
}
export const referralPayoutLabel: Record<string, string> = { not_due: "Not due yet", due: "Due — employer to pay", held: "On hold (30 days)", paid: "Paid to referrer", refunded: "Refunded to employer", voided: "Voided" };
