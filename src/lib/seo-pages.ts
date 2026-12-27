import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { canonicalUrl } from "@/config/site";
import { readSeoPage } from "./public-data.functions";
import { supabase } from "@/integrations/supabase/client";

export const seoRowSchema = z.object({ key: z.string(), title: z.string().nullable(), description: z.string().nullable(), updated_at: z.string().nullable() });
export type SeoRow = z.infer<typeof seoRowSchema>;
export type SeoDefaults = { title: string; description: string; ogDescription?: string };
export const SEO_DEFAULTS: Record<string, SeoDefaults> = {
  home: { title: "JobsAnytime — Jewish Jobs in NY & NJ | Post a free job", description: "Reach 30,000+ job seekers on WhatsApp and JobsAnytime.net. Post a job free, build a free AI resume, and get new jobs by email alerts and WhatsApp. Hiring Just Got Easier." },
  jobs: { title: "All Jobs — JobsAnytime", description: "Search and filter open roles in Jewish communities nationwide.", ogDescription: "Filter roles nationwide by category, pay, location and job type." },
  categories: { title: "Browse Jobs by Category — JobsAnytime", description: "Browse every JobsAnytime job category and subcategory, from office and retail to Jewish education." },
  locations: { title: "Jobs by Location — JobsAnytime", description: "Browse JobsAnytime communities by state and find local jobs near you." },
  employers: { title: "For Employers: Hire in Jewish Communities — JobsAnytime", description: "Post your job free and review applications from job seekers across Jewish communities.", ogDescription: "Hire in Jewish communities. Post your job free and manage applications." },
  terms: { title: "Terms of Use — JobsAnytime", description: "The terms for using JobsAnytime to find jobs and hire across Jewish communities." },
  privacy: { title: "Privacy Policy — JobsAnytime", description: "How JobsAnytime handles personal information for job seekers and employers." },
  help: { title: "Help & FAQ — JobsAnytime", description: "Answers about applying, posting jobs, matching, privacy, payments and safe messaging on JobsAnytime." },
};
export function categorySeoDefaults(name: string, parent?: string): SeoDefaults {
  return { title: `${name} jobs — JobsAnytime`, description: parent ? `Open ${name.toLowerCase()} jobs in ${parent} across Jewish communities nationwide.` : `Open ${name.toLowerCase()} jobs across Jewish communities nationwide.` };
}
export function locationSeoDefaults(name: string): SeoDefaults {
  return { title: `Jobs in ${name} — JobsAnytime`, description: `Open local jobs in the ${name} community on JobsAnytime.` };
}
export function seoPageHead(row: SeoRow | null | undefined, defaults: SeoDefaults, path: string) {
  const title = row?.title?.trim() || defaults.title;
  const description = row?.description?.trim() || defaults.description;
  const ogDescription = row?.description?.trim() || defaults.ogDescription || defaults.description;
  const url = canonicalUrl(path);
  return { meta: [
    { title }, { name: "description", content: description },
    { property: "og:title", content: title }, { property: "og:description", content: ogDescription },
    { property: "og:type", content: "website" }, { property: "og:url", content: url },
    { name: "twitter:card", content: "summary_large_image" },
  ], links: [{ rel: "canonical", href: url }] };
}
/** Aron #24 (Dec 27): a listing page with no live jobs stays out of Google (it is also left out of the sitemap). */
export function noindexWhenEmpty<H extends { meta: Record<string, string>[] }>(head: H, empty: boolean): H {
  return empty ? { ...head, meta: [...head.meta, { name: "robots", content: "noindex, follow" }] } : head;
}
export const seoPageQuery = (key: string) => queryOptions({
  queryKey: ["public", "seo-page", key], staleTime: 60_000,
  queryFn: async () => seoRowSchema.nullable().parse(await readSeoPage({ data: key })),
});
export function seoInputError(title: string, description: string): string | null {
  if (!title.trim() && !description.trim()) return null;
  if (title.trim().length < 10 || title.trim().length > 70) return "Title must be 10–70 characters.";
  if (description.trim().length < 50 || description.trim().length > 160) return "Description must be 50–160 characters.";
  return null;
}
export async function saveSeoPage(key: string, title: string, description: string) {
  const error = seoInputError(title, description);
  if (error) throw new Error(error);
  const { error: rpcError } = await supabase.rpc("admin_set_seo", { _key: z.string().min(1).max(200).parse(key), _title: title.trim(), _description: description.trim() });
  if (rpcError) throw new Error(rpcError.message);
}