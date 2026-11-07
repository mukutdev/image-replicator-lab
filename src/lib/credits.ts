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
  packs: z.array(z.object({ key: z.string(), label: z.string(), cents: z.number() })).default([]),
  history: z.array(z.object({
    id: z.string(), created_at: z.string(), kind: z.string(), amount_cents: z.number(),
    note: z.string().nullable().default(null), job_id: z.string().nullable().default(null), job_title: z.string().nullable().default(null),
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

export async function startCreditCheckout(pack: string, origin: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke("payments", { body: { action: "create_credit_checkout", pack, origin } });
  if (error) throw new PaymentsError(await paymentErrorMessage(error));
  const url = (data as { url?: string } | null)?.url;
  if (!url) throw new PaymentsError(String((data as { message?: string } | null)?.message ?? "Payment couldn't be started. Please try again."));
  return url;
}

/** Parse "Up to $___" input; null when empty or invalid. */
export function limitCents(dollars: string): number | null {
  const n = Number(dollars);
  return dollars.trim() === "" || !Number.isFinite(n) || n < 0 ? null : Math.round(n * 100);
}
export function creditBlocked(p: { used: number; allowance: number; balance_cents?: number | undefined; price_voice_cents?: number | undefined }) {
  return p.used >= p.allowance && (p.balance_cents ?? 0) < (p.price_voice_cents ?? 0);
}
