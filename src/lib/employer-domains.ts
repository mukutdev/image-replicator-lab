import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Employer names for jobs that come in from WhatsApp (they normally show "Private employer").
 * A job whose contact email is on a listed domain shows that name, e.g. bhirednyc.com -> "Bhired NYC".
 * Stored in private.employer_domains; admin-only RPCs: admin_employer_domains, admin_save_employer_domain, admin_delete_employer_domain.
 * Saving or deleting also updates the jobs already on the site. Query keys start with "admin" (not persisted).
 */
const rowSchema = z.object({ domain: z.string(), label: z.string(), updated_at: z.string(), jobs_live: z.number() });
export type EmployerDomain = z.infer<typeof rowSchema>;
const resultSchema = z.object({ domain: z.string(), jobs_updated: z.number() });

type Res = Promise<{ data: unknown; error: { message: string } | null }>;
const db = () => supabase as unknown as { rpc: (fn: string, args?: Record<string, unknown>) => Res };

export const employerDomainsQuery = (userId: string) => queryOptions({
  queryKey: ["admin", "employer-domains", userId],
  enabled: !!userId,
  queryFn: async (): Promise<EmployerDomain[]> => {
    const { data, error } = await db().rpc("admin_employer_domains");
    if (error) throw new Error(error.message);
    return z.array(rowSchema).parse(data ?? []);
  },
});

/** Same clean-up the database does, so the form shows what will be saved: "Yosef@BHiredNYC.com" -> "bhirednyc.com". */
export function cleanDomain(input: string): string {
  return input.trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, "").replace(/^.*@/, "").replace(/[/?#].*$/, "");
}

export async function saveEmployerDomain(domain: string, label: string, oldDomain: string | null) {
  const { data, error } = await db().rpc("admin_save_employer_domain", { _domain: cleanDomain(domain), _label: label.trim(), _old_domain: oldDomain });
  if (error) throw new Error(error.message);
  return resultSchema.parse(data);
}

export async function deleteEmployerDomain(domain: string) {
  const { data, error } = await db().rpc("admin_delete_employer_domain", { _domain: domain });
  if (error) throw new Error(error.message);
  return resultSchema.parse(data);
}
