import { z } from "zod";
import { track } from "@/lib/site-analytics";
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

export const ALERT_JOB_TYPES = [
  { value: "full_time", label: "Full time" },
  { value: "part_time", label: "Part time" },
  { value: "temporary", label: "Temporary" },
  { value: "contract", label: "Contract" },
  { value: "internship", label: "Internship" },
] as const;
export type PayPeriod = "hour" | "week" | "month" | "year";
export const PAY_PERIODS: { value: PayPeriod; label: string }[] = [
  { value: "hour", label: "per hour" }, { value: "week", label: "per week" }, { value: "month", label: "per month" }, { value: "year", label: "per year" },
];
export type AlertFilters = { employmentTypes: string[]; minPay: string; minPayPeriod: PayPeriod };
export const emptyAlertFilters = (): AlertFilters => ({ employmentTypes: [], minPay: "", minPayPeriod: "hour" });
export const MIN_PAY_NOTE = "Jobs that don't list pay won't be sent when a minimum is set.";

/** Optional create_job_alert filter args; none picked / empty / 0 = null (no filter). */
export function alertFilterArgs(f: AlertFilters | undefined): { _employment_types: string[] | null; _min_pay: number | null; _min_pay_period: PayPeriod | null } {
  const types = f?.employmentTypes.filter(Boolean) ?? [];
  const pay = f ? Number(f.minPay) : NaN;
  const hasPay = Number.isFinite(pay) && pay > 0;
  return { _employment_types: types.length ? types : null, _min_pay: hasPay ? pay : null, _min_pay_period: hasPay ? f!.minPayPeriod : null };
}

export async function createJobAlert(email: string, frequency: AlertFrequency, target: AlertTarget, filters?: AlertFilters): Promise<CreateAlertResult> {
  // exactOptionalPropertyTypes: only include optional args when they have a value.
  const args: { _email: string; _frequency: string; _label: string; _category_slug?: string; _subcategory_slug?: string; _market_slug?: string } = {
    _email: email.trim(),
    _frequency: frequency,
    _label: buildAlertLabel(target),
  };
  if (target.categorySlug) args._category_slug = target.categorySlug;
  if (target.subcategorySlug) args._subcategory_slug = target.subcategorySlug;
  if (target.marketSlug) args._market_slug = target.marketSlug;
  // Generated types mark the filters optional non-null; the RPC treats null as "any".
  const res = await supabase.rpc("create_job_alert", { ...args, ...alertFilterArgs(filters) } as unknown as typeof args);
  const out = createResultSchema.parse(unwrap(res));
  track("job_alert_created", { method: frequency, category: target.categorySlug, sub: target.subcategorySlug, location: target.marketSlug });
  return out;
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
  employment_types: z.array(z.string()).nullable().optional(),
  min_pay: z.number().nullable().optional(),
  min_pay_period: z.string().nullable().optional(),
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

/* C20: WhatsApp job alerts (opt-in per alert). The site queues matching jobs; the WhatsApp sender delivers them. */
/* Dec 24 (#42): WhatsApp only sends to a phone after its owner messaged us the code "JA 1234" (confirmed). */
const whatsappSchema = z.object({ phone: z.string().nullable(), alert_ids: z.array(z.string()), confirmed: z.boolean().default(true), code: z.string().nullable().default(null) });
export type AlertWhatsApp = z.infer<typeof whatsappSchema>;
type RpcFn = (n: string, a?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
export async function myAlertWhatsApp(): Promise<AlertWhatsApp> {
  const { data, error } = await (supabase.rpc as unknown as RpcFn)("my_alert_whatsapp");
  if (error) throw new Error(error.message);
  return whatsappSchema.parse(data);
}
export async function setAlertWhatsApp(id: string, on: boolean, phone?: string): Promise<{ confirmed: boolean; code: string | null }> {
  const { data, error } = await (supabase.rpc as unknown as RpcFn)("set_my_alert_whatsapp", { _id: id, _on: on, ...(phone ? { _phone: phone } : {}) });
  if (error) throw new Error(error.message);
  return z.object({ confirmed: z.boolean().default(true), code: z.string().nullable().default(null) }).parse(data ?? {});
}
/** Opens WhatsApp to our number with the opt-in code typed in. */
export const whatsappOptinLink = (number: string, code: string) => `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(`JA ${code}`)}`;
/** 10-digit US number (or 11 starting with 1). */
export const whatsappPhoneOk = (p: string) => { const d = p.replace(/\D/g, ""); return d.length === 10 || (d.length === 11 && d.startsWith("1")); };
