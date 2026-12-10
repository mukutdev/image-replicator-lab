import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * E45 knowledge base (public.help_articles). Published articles are public; admins also see drafts (RLS).
 * Search while typing goes through search_help_articles (prefix match, ranked). Admin edits via admin_save_help_article.
 * Query keys start with "help-articles" (not persisted).
 */
export const HELP_AUDIENCES = [
  { id: "candidate", label: "Job seekers" },
  { id: "employer", label: "Employers" },
  { id: "all", label: "Everyone" },
] as const;
export type HelpAudience = (typeof HELP_AUDIENCES)[number]["id"];

const articleSchema = z.object({
  id: z.string(), slug: z.string(), audience: z.enum(["all", "candidate", "employer"]), title: z.string(), summary: z.string(),
  body: z.string(), keywords: z.array(z.string()).default([]), published: z.boolean(), sort_order: z.number(), updated_at: z.string(),
});
export type HelpArticle = z.infer<typeof articleSchema>;
const hitSchema = z.object({ slug: z.string(), title: z.string(), summary: z.string(), audience: z.string() });
export type HelpHit = z.infer<typeof hitSchema>;

type Res = Promise<{ data: unknown; error: { message: string } | null }>;
type Untyped = {
  from: (t: string) => { select: (c: string) => { order: (c: string) => Res; eq: (c: string, v: string) => { maybeSingle: () => Res } } };
  rpc: (fn: string, args: Record<string, unknown>) => Res;
};
const db = () => supabase as unknown as Untyped;
const COLS = "id, slug, audience, title, summary, body, keywords, published, sort_order, updated_at";

export async function listHelpArticles(): Promise<HelpArticle[]> {
  const { data, error } = await db().from("help_articles").select(COLS).order("sort_order");
  if (error) throw new Error(error.message);
  return z.array(articleSchema).parse(data ?? []);
}
export async function getHelpArticle(slug: string): Promise<HelpArticle | null> {
  const { data, error } = await db().from("help_articles").select(COLS).eq("slug", slug).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? articleSchema.parse(data) : null;
}
export async function searchHelpArticles(q: string, limit = 5): Promise<HelpHit[]> {
  const text = q.trim().slice(0, 120);
  if (text.length < 2) return [];
  const { data, error } = await db().rpc("search_help_articles", { _q: text, _limit: limit });
  if (error) throw new Error(error.message);
  return z.array(hitSchema).parse(data ?? []);
}

export const helpArticlesQuery = () => queryOptions({ queryKey: ["help-articles", "list"], queryFn: listHelpArticles, staleTime: 5 * 60_000 });
export const helpArticleQuery = (slug: string) => queryOptions({ queryKey: ["help-articles", "one", slug], queryFn: () => getHelpArticle(slug), staleTime: 5 * 60_000 });
export const helpSearchQuery = (q: string, limit = 5) => queryOptions({ queryKey: ["help-articles", "search", q.trim().toLowerCase(), limit], queryFn: () => searchHelpArticles(q, limit), staleTime: 60_000 });

/** Groups published articles for the Help page, in HELP_AUDIENCES order. */
export function groupByAudience(list: HelpArticle[]) {
  return HELP_AUDIENCES.map((a) => ({ ...a, items: list.filter((x) => x.published && x.audience === a.id) })).filter((g) => g.items.length);
}

/** Turns a title into a web address part: "How do I apply?" -> "how-do-i-apply". */
export function slugify(title: string) {
  return title.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/g, "");
}
export function parseKeywords(text: string): string[] {
  return [...new Set(text.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean))].slice(0, 20);
}

export type HelpArticleInput = { id: string | null; slug: string; audience: HelpAudience; title: string; summary: string; body: string; keywords: string[]; published: boolean; sort_order: number };
export async function saveHelpArticle(a: HelpArticleInput): Promise<HelpArticle> {
  const { data, error } = await db().rpc("admin_save_help_article", {
    _id: a.id, _slug: a.slug, _audience: a.audience, _title: a.title, _summary: a.summary, _body: a.body, _keywords: a.keywords, _published: a.published, _sort_order: a.sort_order,
  });
  if (error) throw new Error(error.message);
  return articleSchema.parse(data);
}
