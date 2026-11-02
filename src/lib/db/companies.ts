import { sessionUser } from "@/lib/auth-session";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "./errors";
import { compact, type Insert } from "./types";

import { PUBLIC_COMPANY_COLS as PUBLIC_COLS } from "./jobs";

export async function getCompanyBySlug(slug: string) {
  return unwrap(await supabase.from("companies").select(PUBLIC_COLS).eq("slug", slug).eq("is_demo", false).maybeSingle());
}

/** Company the signed-in user belongs to (via company_members). */
export async function getMyCompany() {
  const u = { user: await sessionUser() };
  if (!u.user) return null;
  const m = unwrap(
    await supabase.from("company_members").select("company_id, member_role").eq("user_id", u.user.id).limit(1).maybeSingle(),
  );
  if (!m) return null;
  return unwrap(await supabase.from("companies").select(PUBLIC_COLS).eq("id", m.company_id).maybeSingle());
}

export const companySchema = z.object({
  name: z.string().trim().min(2).max(120),
  account_type: z.enum(["company", "agency"]).default("company"),
  about: z.string().trim().max(2000).nullable().optional(),
  website: z.string().trim().url().max(200).nullable().optional().or(z.literal("")),
  city: z.string().trim().max(80).nullable().optional(),
  state: z.string().trim().max(40).nullable().optional(),
  logo_url: z.string().url().max(500).nullable().optional(),
});

/** Insert with owner_id = me. Slug, membership and is_demo are handled by the database. */
export async function createMyCompany(input: z.input<typeof companySchema>) {
  const values = companySchema.parse(input);
  const u = { user: await sessionUser() };
  if (!u.user) throw new Error("Please sign in to continue.");
  return unwrap(
    await supabase.from("companies").insert({ ...compact(values), website: values.website || null, owner_id: u.user.id } as Insert<"companies">).select(PUBLIC_COLS).single(),
  );
}

export async function updateCompany(id: string, input: Partial<z.input<typeof companySchema>>) {
  const values = companySchema.partial().parse(input);
  return unwrap(
    await supabase.from("companies").update(compact({ ...values, website: values.website === undefined ? undefined : values.website || null })).eq("id", id).select(PUBLIC_COLS).single(),
  );
}
