import { sessionUser } from "@/lib/auth-session";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "./errors";
import { compact, type Insert } from "./types";

import { PUBLIC_COMPANY_COLS as PUBLIC_COLS } from "./jobs";

export async function getCompanyBySlug(slug: string) {
  return unwrap(await supabase.from("companies").select(PUBLIC_COLS).eq("slug", slug).eq("is_demo", false).maybeSingle());
}

/** Plain words of a name or address part: "Bhired NYC" and "bhired-nyc" both give "bhired nyc". */
export const nameKey = (v: string) => v.toLowerCase().replace(/-[0-9a-f]{6}$/, "").replace(/[^a-z0-9]+/g, " ").trim();

/** Of several companies, the one an unknown company address most likely meant: names that match the address word for
 *  word, or where one starts with the other ("bhired nyc" → "Bhired"), and only companies with live jobs. Most live jobs wins. */
export function pickCompanyForSlug(slug: string, rows: { slug: string; name: string; live: number }[]): string | null {
  const want = nameKey(slug);
  if (!want) return null;
  const fits = rows.filter((r) => {
    const have = nameKey(r.name);
    return r.live > 0 && !!have && (have === want || want.startsWith(`${have} `) || have.startsWith(`${want} `));
  });
  fits.sort((a, b) => b.live - a.live);
  return fits[0]?.slug ?? null;
}

/** Aron #4: an old or hand-typed company address (/companies/bhired-nyc) finds the real company page instead of "couldn't find". */
export async function findCompanySlugFallback(slug: string): Promise<string | null> {
  const first = nameKey(slug).split(" ")[0];
  if (!first || first.length < 3) return null;
  const cos = unwrap(await supabase.from("companies").select("id, slug, name").eq("is_demo", false).ilike("name", `${first}%`).limit(10)) ?? [];
  if (!cos.length) return null;
  const jobs = unwrap(await supabase.from("jobs").select("company_id").in("company_id", cos.map((c) => c.id))
    .eq("status", "active").eq("is_demo", false).is("employer_label", null).gt("expires_at", new Date().toISOString()).limit(1000)) ?? [];
  const live = new Map<string, number>();
  for (const j of jobs) live.set(j.company_id, (live.get(j.company_id) ?? 0) + 1);
  return pickCompanyForSlug(slug, cos.filter((c) => c.slug).map((c) => ({ slug: c.slug as string, name: c.name, live: live.get(c.id) ?? 0 })));
}

/** Company the signed-in user belongs to (via company_members). */
export async function getMyCompany() {
  const u = { user: await sessionUser() };
  if (!u.user) return null;
  const m = unwrap(
    await supabase.from("company_members").select(`company:companies(${PUBLIC_COLS})`).eq("user_id", u.user.id).limit(1).maybeSingle(),
  );
  if (!m) return null;
  return m.company;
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
