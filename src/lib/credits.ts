import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatCents, paymentErrorMessage, PaymentsError } from "@/lib/payments";

export const creditsSchema = z.object({
  company_id: z.string().nullable().default(null),
  balance_cents: z.number().default(0),
  price_voice_cents: z.number().default(0),
  price_video_cents: z.number().default(0),
  included_per_post: z.number().default(0),
  custom_min_cents: z.number().default(1000),
  custom_max_cents: z.number().default(100000),
  packs: z.array(z.object({ key: z.string(), label: z.string(), cents: z.number() })).default([]),
  history: z.array(z.object({
    id: z.string(), created_at: z.string(), kind: z.string(), amount_cents: z.number(),
    note: z.string().nullable().default(null), job_id: z.string().nullable().default(null), job_title: z.string().nullable().default(null),
    stripe_session_id: z.string().nullable().default(null),
  })).default([]),
});
export type Credits = z.infer<typeof creditsSchema>;
export type CreditEntry = Credits["history"][number];

export async function getCredits(companyId?: string): Promise<Credits> {
  const { data, error } = await supabase.rpc("employer_credits", companyId ? { _company_id: companyId } : {});
  if (error) throw new Error(error.message);
  return creditsSchema.parse(data ?? {});
}
export const creditsQuery = (userId: string) => queryOptions({ queryKey: ["employer", "credits", userId], queryFn: () => getCredits() });

/** "$0.50" style money, dropping ".00" for whole dollars ("$1"). */
export const shortMoney = (cents: number) => cents % 100 === 0 ? `$${cents / 100}` : formatCents(cents);

export function creditExplainer(c: Pick<Credits, "included_per_post" | "price_voice_cents" | "price_video_cents">) {
  return `Each paid post includes ${c.included_per_post} voice or video interviews. After that, each interview uses ${shortMoney(c.price_voice_cents)} (voice) or ${shortMoney(c.price_video_cents)} (video) from this credit.`;
}
export function creditWhat(e: Pick<CreditEntry, "kind" | "note">) {
  if (e.kind === "topup") return "Credit added";
  if (e.kind === "usage") return e.note || "Interview";
  if (e.kind === "adjustment") return `Adjustment: ${e.note ?? ""}`.trim();
  if (e.kind === "refund") return "Refund";
  return e.note || e.kind;
}
export const signedCents = (cents: number) => `${cents < 0 ? "−" : "+"}${formatCents(Math.abs(cents))}`;

/** "Used for" cell content for a credit history row; never a bare dash. */
export function creditUsedFor(e: Pick<CreditEntry, "kind" | "job_id" | "job_title" | "stripe_session_id">): { label: string; jobId: string | null; sessionId: string | null } {
  if (e.kind === "usage") return { label: e.job_title || "Interview", jobId: e.job_id, sessionId: null };
  if (e.kind === "topup") return { label: "Card payment", jobId: null, sessionId: e.stripe_session_id };
  if (e.kind === "adjustment") return { label: "By JobsAnytime support", jobId: null, sessionId: null };
  if (e.kind === "refund") return { label: "Card refund", jobId: null, sessionId: e.stripe_session_id };
  return { label: "Account credit", jobId: null, sessionId: null };
}

export async function startCreditCheckout(pack: string, origin: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke("payments", { body: { action: "create_credit_checkout", pack, origin } });
  if (error) throw new PaymentsError(await paymentErrorMessage(error));
  const url = (data as { url?: string } | null)?.url;
  if (!url) throw new PaymentsError(String((data as { message?: string } | null)?.message ?? "Payment couldn't be started. Please try again."));
  return url;
}

export async function startCustomCreditCheckout(amountCents: number, origin: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke("payments", { body: { action: "create_credit_checkout", amount_cents: amountCents, origin } });
  if (error) throw new PaymentsError(await paymentErrorMessage(error));
  const url = (data as { url?: string } | null)?.url;
  if (!url) throw new PaymentsError(String((data as { message?: string } | null)?.message ?? "Payment couldn't be started. Please try again."));
  return url;
}

/** Hint text for the custom amount input, from server min/max. */
export function customCreditHint(c: Pick<Credits, "custom_min_cents" | "custom_max_cents">) {
  const money = (cents: number) => cents % 100 === 0 ? `$${(cents / 100).toLocaleString("en-US")}` : formatCents(cents);
  return `Enter ${money(c.custom_min_cents)} to ${money(c.custom_max_cents)}`;
}

/** Error text when the custom amount is out of range or not whole dollars; null when valid or empty. */
export function customCreditError(dollars: string, c: Pick<Credits, "custom_min_cents" | "custom_max_cents">): string | null {
  if (dollars.trim() === "") return null;
  const n = Number(dollars);
  if (!Number.isInteger(n) || n * 100 < c.custom_min_cents || n * 100 > c.custom_max_cents) return customCreditHint(c);
  return null;
}

/** "≈ 50 voice or 25 video interviews" from server per-interview prices, rounded down. */
export function interviewEstimate(cents: number, c: Pick<Credits, "price_voice_cents" | "price_video_cents">): string | null {
  const voice = c.price_voice_cents > 0 ? Math.floor(cents / c.price_voice_cents) : 0;
  const video = c.price_video_cents > 0 ? Math.floor(cents / c.price_video_cents) : 0;
  if (voice <= 0 && video <= 0) return null;
  return `≈ ${voice} voice or ${video} video interviews`;
}

/** Parse "Up to $___" input; null when empty or invalid. */
export function limitCents(dollars: string): number | null {
  const n = Number(dollars);
  return dollars.trim() === "" || !Number.isFinite(n) || n < 0 ? null : Math.round(n * 100);
}
export function creditBlocked(p: { used: number; allowance: number; balance_cents?: number | undefined; price_voice_cents?: number | undefined }) {
  return p.used >= p.allowance && (p.balance_cents ?? 0) < (p.price_voice_cents ?? 0);
}
