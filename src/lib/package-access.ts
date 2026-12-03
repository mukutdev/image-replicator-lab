import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export async function packageRpc(name: string, args?: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await (supabase.rpc as unknown as (name: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(name, args);
  if (error) throw new Error(error.message);
  return data;
}
export const allowanceSchema = z.object({ paying: z.boolean(), used: z.number(), limit: z.number(), can_contact_new: z.boolean() });
export type ContactAllowance = z.infer<typeof allowanceSchema>;
export const contactAllowanceQuery = (userId: string) => queryOptions({ queryKey: ["employer", "contact-allowance", userId], enabled: !!userId, staleTime: 30_000, queryFn: async () => allowanceSchema.parse(await packageRpc("my_contact_allowance")) });
export function canContactPerson(allowance: ContactAllowance | undefined, person: { applied?: boolean | null; invited?: boolean | null; contacted?: boolean | null }, contactedNow = false) {
  return !!(person.applied || person.invited || person.contacted || contactedNow || allowance?.can_contact_new);
}
// Existing conversations, invites and applications supply company-wide membership; never persist these private IDs.
export const contactedCandidatesQuery = (userId: string, companyId: string) => queryOptions({
  queryKey: ["employer", "contacted-candidates", userId, companyId], enabled: !!companyId, staleTime: 30_000,
  queryFn: async () => {
    const ids = new Set<string>();
    await Promise.all(["conversations", "job_invites", "applications"].map(async source => {
      for (let offset = 0; ; offset += 1000) {
        const result = source === "applications"
          ? await supabase.from("applications").select("id,candidate_id,jobs!inner(company_id)").eq("jobs.company_id", companyId).order("id").range(offset, offset + 999)
          : source === "job_invites"
            ? await supabase.from("job_invites").select("id,candidate_id").eq("company_id", companyId).order("id").range(offset, offset + 999)
            : await supabase.from("conversations").select("id,candidate_id").eq("company_id", companyId).order("id").range(offset, offset + 999);
        if (result.error) throw new Error(result.error.message);
        for (const row of result.data ?? []) ids.add(row.candidate_id);
        if ((result.data?.length ?? 0) < 1000) break;
      }
    }));
    return ids;
  },
});
export const verificationSchema = z.object({ status: z.enum(["none", "requested", "verified", "rejected"]), admin_note: z.string().nullable().optional() });
export const agencyVerificationQuery = (userId: string) => queryOptions({ queryKey: ["employer", "agency-verification", userId], enabled: !!userId, queryFn: async () => verificationSchema.parse(await packageRpc("my_agency_verification")) });
export const verificationNoteSchema = z.string().max(500);
export const requestAgencyVerification = (note: string) => packageRpc("request_agency_verification", { _note: verificationNoteSchema.parse(note.trim()) });
export function planStartLabel(trialDays: number) { return trialDays > 0 ? `Start ${trialDays}-day free trial` : "Start plan"; }
/** Plan card button and line under it (client copy). Checkout dialog keeps planStartLabel/planTrialTerms. */
export function planCardLabel(trialDays: number) { return trialDays > 0 ? "Try now — Free" : "Start plan"; }
export function planCardTerms(trialDays: number, price: string) { return trialDays > 0 ? `Free for ${trialDays} days, then ${price}/month. Cancel anytime.` : "Billed monthly. Cancel anytime."; }
export function planTrialBadge(trialDays: number) { return trialDays === 7 ? "1-week free trial" : `${trialDays}-day free trial`; }
export function planTrialTerms(trialDays: number) { return `Card needed. First payment after ${trialDays} days. Cancel any time before and you won't be charged.`; }
export const planAccessSchema = z.object({ trial_days: z.number().int().min(0).max(30), verified_only: z.boolean() });
export const agencyRowSchema = z.object({ company_id: z.string(), company_name: z.string(), account_type: z.string(), website: z.string().nullable(), city: z.string().nullable(), state: z.string().nullable(), status: z.string(), note: z.string().nullable(), admin_note: z.string().nullable(), requested_at: z.string().nullable(), decided_at: z.string().nullable() });
export const adminAgencyQuery = (userId: string, status = "requested") => queryOptions({ queryKey: ["admin", "agency-verification", userId, status], enabled: !!userId, refetchInterval: 60_000, queryFn: async () => z.array(agencyRowSchema).parse(await packageRpc("admin_agency_verifications", { _status: status })) });