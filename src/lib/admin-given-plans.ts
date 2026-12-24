import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

/** Dec 24: monthly plans given by admin without Stripe (admin_manual_plans / admin_grant_plan / admin_end_manual_plan). */
export const givenPlanSchema = z.object({
  id: z.string(), company_id: z.string(), company: z.string(), plan_key: z.string(), plan: z.string(),
  starts_at: z.string(), ends_at: z.string(), paid_cents: z.number().nullable().default(null), note: z.string().nullable().default(null),
  source: z.string().default("admin"), created_at: z.string(), ended_at: z.string().nullable().default(null),
  live: z.boolean().default(false), stripe_plan: z.boolean().default(false),
});
export type GivenPlan = z.infer<typeof givenPlanSchema>;

type Call = (n: string, a?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
const call = supabase.rpc.bind(supabase) as unknown as Call;

export async function getGivenPlans(companyId?: string): Promise<GivenPlan[]> {
  const { data, error } = await call("admin_manual_plans", companyId ? { _company: companyId } : {});
  if (error) throw new Error(error.message);
  return z.array(givenPlanSchema).parse(data ?? []);
}

export async function givePlan(companyId: string, planKey: string, months: number, paidCents: number | null, note: string): Promise<{ ends_at: string }> {
  const { data, error } = await call("admin_grant_plan", { _company: companyId, _plan_key: planKey, _months: months, _paid_cents: paidCents, _note: note.trim() || null });
  if (error) throw new Error(error.message);
  return z.object({ ends_at: z.string() }).parse(data);
}

export async function endGivenPlan(id: string): Promise<void> {
  const { error } = await call("admin_end_manual_plan", { _id: id });
  if (error) throw new Error(error.message);
}

/** "" = nothing entered; otherwise whole cents 0–$100,000, else null (invalid). */
export function parsePaid(value: string): number | "" | null {
  const v = value.trim();
  if (!v) return "";
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return null;
  const cents = Math.round(n * 100);
  return cents <= 10_000_000 ? cents : null;
}
