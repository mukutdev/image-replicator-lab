import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { paymentErrorMessage } from "@/lib/payments";

/** Admin promo codes (Stripe promotion codes) via the admin-only "admin-promos" function. Checkout already accepts them. */
export const promoRowSchema = z.object({
  id: z.string(), code: z.string(), active: z.boolean(),
  percent_off: z.number().nullable(), amount_off_cents: z.number().nullable(),
  times_redeemed: z.number(), max_redemptions: z.number().nullable(),
  expires_at: z.string().nullable(), first_time_only: z.boolean(),
  created_at: z.string().nullable(), livemode: z.boolean(),
});
export type PromoRow = z.infer<typeof promoRowSchema>;

async function call(body: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await supabase.functions.invoke("admin-promos", { body });
  if (error) throw new Error(await paymentErrorMessage(error));
  if (data && typeof data === "object" && "error" in data && data.error) throw new Error(String(data.error));
  return data;
}

export async function listPromos(): Promise<PromoRow[]> {
  const data = await call({ action: "list" });
  return z.object({ codes: z.array(promoRowSchema) }).parse(data).codes;
}

export interface NewPromo { code: string; kind: "percent" | "amount"; value: string; maxUses: string; endsOn: string; firstTimeOnly: boolean }

export async function createPromo(p: NewPromo): Promise<void> {
  const n = Number(p.value);
  await call({
    action: "create",
    code: p.code.trim().toUpperCase(),
    ...(p.kind === "percent" ? { percent_off: n } : { amount_off_cents: Math.round(n * 100) }),
    ...(p.maxUses.trim() ? { max_redemptions: Number(p.maxUses) } : {}),
    // End of the chosen day, local time
    ...(p.endsOn ? { expires_at: new Date(`${p.endsOn}T23:59:00`).toISOString() } : {}),
    first_time_only: p.firstTimeOnly,
  });
}

export async function setPromoActive(id: string, active: boolean): Promise<void> {
  await call({ action: "set_active", id, active });
}

export function promoDiscountLabel(r: Pick<PromoRow, "percent_off" | "amount_off_cents">): string {
  if (r.percent_off != null) return `${r.percent_off}% off`;
  if (r.amount_off_cents != null) return `$${(r.amount_off_cents / 100).toFixed(r.amount_off_cents % 100 ? 2 : 0)} off`;
  return "—";
}
