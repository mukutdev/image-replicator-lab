import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { categoryBySlug, subBySlug } from "@/config/categories";
import { markets } from "@/mocks/markets";
import { unwrap } from "./errors";

export type AlertFrequency = "daily" | "instant";

export type AlertTarget = {
  categorySlug?: string | undefined;
  subcategorySlug?: string | undefined;
  marketSlug?: string | undefined;
};

/** Characters the backend label cleaner allows: letters, numbers, spaces, & , ' ( ) - */
const LABEL_ALLOWED = /[^A-Za-z0-9 &,()'\-]/g;

/**
 * Friendly alert name from config names, e.g. "Real Estate & Property Management jobs in Monsey, NY".
 * Falls back gracefully when a side is missing.
 */
export function buildAlertLabel(target: AlertTarget): string {
  const cat = target.categorySlug ? categoryBySlug(target.categorySlug) : undefined;
  const sub = target.categorySlug ? subBySlug(target.categorySlug, target.subcategorySlug) : undefined;
  const market = target.marketSlug ? markets.find((m) => m.slug === target.marketSlug) : undefined;
  const subject = sub?.name ?? cat?.name;
  let label: string;
  if (subject && market) label = `${subject} jobs in ${market.name}`;
  else if (subject) label = `${subject} jobs`;
  else if (market) label = `Jobs in ${market.name}`;
  else label = "All new jobs";
  return label.replace(LABEL_ALLOWED, "").replace(/\s{2,}/g, " ").trim();
}

const createResultSchema = z.object({
  ok: z.boolean(),
  status: z.enum(["pending", "active"]).optional(),
  already: z.boolean().optional(),
  label: z.string().optional(),
});
export type CreateAlertResult = z.infer<typeof createResultSchema>;

export async function createJobAlert(email: string, frequency: AlertFrequency, target: AlertTarget): Promise<CreateAlertResult> {
  // exactOptionalPropertyTypes: only include optional args when they have a value.
  const args: { _email: string; _frequency: string; _label: string; _category_slug?: string; _subcategory_slug?: string; _market_slug?: string } = {
    _email: email.trim(),
    _frequency: frequency,
    _label: buildAlertLabel(target),
  };
  if (target.categorySlug) args._category_slug = target.categorySlug;
  if (target.subcategorySlug) args._subcategory_slug = target.subcategorySlug;
  if (target.marketSlug) args._market_slug = target.marketSlug;
  const res = await supabase.rpc("create_job_alert", args);
  return createResultSchema.parse(unwrap(res));
}

const tokenResultSchema = z.object({
  ok: z.boolean(),
  label: z.string().optional(),
  frequency: z.string().optional(),
});

export async function confirmJobAlert(token: string) {
  const res = await supabase.rpc("confirm_job_alert", { _token: token });
  return tokenResultSchema.parse(unwrap(res));
}

export async function unsubscribeJobAlert(token: string) {
  const res = await supabase.rpc("unsubscribe_job_alert", { _token: token });
  return tokenResultSchema.parse(unwrap(res));
}

const alertRowSchema = z.object({
  id: z.string(),
  label: z.string(),
  category_slug: z.string().nullable(),
  subcategory_slug: z.string().nullable(),
  market_slug: z.string().nullable(),
  frequency: z.string(),
  status: z.string(),
  created_at: z.string(),
  last_sent_at: z.string().nullable(),
});
export type JobAlertRow = z.infer<typeof alertRowSchema>;

export async function myJobAlerts(): Promise<JobAlertRow[]> {
  const res = await supabase.rpc("my_job_alerts");
  return z.array(alertRowSchema).parse(unwrap(res));
}

export async function updateMyJobAlert(id: string, update: { frequency?: AlertFrequency; unsubscribe?: boolean }) {
  const res = await supabase.rpc("update_my_job_alert", {
    _id: id,
    // Generated types mark _frequency required; the function treats null as "keep current".
    _frequency: update.frequency ?? (null as unknown as string),
    _unsubscribe: update.unsubscribe ?? false,
  });
  unwrap(res);
}
