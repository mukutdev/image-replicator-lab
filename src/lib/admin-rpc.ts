import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { queryOptions } from "@tanstack/react-query";

type Functions = Database["public"]["Functions"];
type RpcArgs<N extends keyof Functions> = N extends "admin_ai_content" ? { _type: "job_post" | "outreach" | "interview_summary" | null; _limit: number } : N extends "admin_save_category" | "admin_save_subcategory" ? Omit<Functions[N]["Args"], "_slug"> & { _slug: string | null } : Functions[N]["Args"];
/** Existing RPCs authorize through RLS; preserve their user-facing error text. */
export async function adminRpc<N extends keyof Functions>(name: N, args?: RpcArgs<N>): Promise<Functions[N]["Returns"]> {
  // Generated PostgreSQL types omit nullable input arguments; pass the actual null through unchanged.
  const { data, error } = await supabase.rpc(name, args as Functions[N]["Args"]);
  if (error) throw new Error(error.message);
  return data as Functions[N]["Returns"];
}
const sub = z.object({ slug: z.string(), name: z.string(), keywords: z.array(z.string()), active: z.boolean(), jobs_total: z.number(), jobs_live: z.number() });
export const adminCategorySchema = z.object({ slug: z.string(), name: z.string(), icon: z.string(), keywords: z.array(z.string()), popular: z.boolean(), sort_order: z.number(), active: z.boolean(), jobs_total: z.number(), jobs_live: z.number(), alerts: z.number(), subcategories: z.array(sub) });
export type AdminCategory = z.infer<typeof adminCategorySchema>;
export const adminCategoriesQuery = (userId: string) => queryOptions({ queryKey: ["admin", "categories", userId], queryFn: async () => z.array(adminCategorySchema).parse(await adminRpc("admin_category_tree")) });
const attentionSchema = z.object({ total: z.number(), items: z.array(z.object({ key: z.string(), label: z.string(), severity: z.enum(["high", "medium", "low"]), count: z.number(), oldest_at: z.string().nullable() })) });
export const attentionQuery = (userId: string) => queryOptions({ queryKey: ["admin", "attention", userId], queryFn: async () => attentionSchema.parse(await adminRpc("admin_attention")), refetchInterval: 60_000, refetchOnWindowFocus: "always" as const });
export const adminPricesQuery = (userId: string) => queryOptions({ queryKey: ["admin", "prices", userId], queryFn: () => adminRpc("admin_prices") });
export const priceHistoryQuery = (userId: string) => queryOptions({ queryKey: ["admin", "price-history", userId], queryFn: () => adminRpc("admin_price_history", { _limit: 20 }) });
export const rpcMessage = (e: unknown) => e instanceof Error ? e.message : "Something went wrong. Please try again.";
export function reorder<T>(rows: T[], index: number, direction: -1 | 1): T[] {
  const next = [...rows], target = index + direction;
  const a = next[index], b = next[target];
  if (a === undefined || b === undefined) return next;
  next[index] = b; next[target] = a;
  return next;
}
export const dollarsToCents = (value: string) => z.number().int().nonnegative().parse(Math.round(z.number().finite().nonnegative().parse(Number(value)) * 100));