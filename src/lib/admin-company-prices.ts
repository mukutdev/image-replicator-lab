import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** B5 per-company prices over admin_company_prices / admin_set_company_price (admin-only RPCs, audit-logged server side). */
export const companyPriceSchema = z.object({
  key: z.string(), label: z.string(), kind: z.string(), list_cents: z.number(),
  override_cents: z.number().nullable().default(null), note: z.string().nullable().default(null), updated_at: z.string().nullable().default(null),
});
export type CompanyPrice = z.infer<typeof companyPriceSchema>;

type Call = (n: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
const call = supabase.rpc.bind(supabase) as unknown as Call;

const KIND_ORDER: Record<string, number> = { post: 0, pack: 1, plan: 2 };
/** Posts, then packs, then plans; cheapest first inside each group (keeps 3 / 5 / 10 packs in size order). */
export function sortCompanyPrices(rows: CompanyPrice[]): CompanyPrice[] {
  return [...rows].sort((a, b) => (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9) || a.list_cents - b.list_cents);
}

export async function getCompanyPrices(companyId: string): Promise<CompanyPrice[]> {
  const { data, error } = await call("admin_company_prices", { _company: companyId });
  if (error) throw new Error(error.message);
  return sortCompanyPrices(z.array(companyPriceSchema).parse(data ?? []));
}
export const companyPricesQuery = (userId: string | undefined, companyId: string) =>
  queryOptions({ queryKey: ["admin", "company-prices", userId, companyId], queryFn: () => getCompanyPrices(companyId) });

/** cents null = back to the list price. */
export async function setCompanyPrice(companyId: string, key: string, cents: number | null): Promise<void> {
  const { error } = await call("admin_set_company_price", { _company: companyId, _key: key, _cents: cents, _note: null });
  if (error) throw new Error(error.message);
}

/** "" = no custom price; otherwise whole cents between $1 and $10,000, else null (invalid). */
export function parseCustomPrice(value: string): number | "" | null {
  const v = value.trim();
  if (!v) return "";
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  const cents = Math.round(n * 100);
  return cents >= 100 && cents <= 1_000_000 ? cents : null;
}
