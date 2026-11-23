import { supabase } from "@/integrations/supabase/client";
import { activeCategories, categoryBySlug, subBySlug } from "@/config/categories";
import { ARRANGEMENT, EMPLOYMENT, labelOf } from "@/lib/employer-jobs";
import type { EmploymentType, WorkArrangement } from "@/lib/db/types";

export type SalaryPeriod = "hour" | "day" | "week" | "month" | "year";
type Pair = { category_slug: string | null; subcategory_slug: string | null };

export interface AiJobResult extends Pair {
  notices?: string[] | null;
  title: string | null;
  description: string | null;
  alternatives: Pair[] | null;
  employment_type: EmploymentType | null;
  work_arrangement: WorkArrangement | null;
  city: string | null;
  state: string | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_period: SalaryPeriod | null;
}

export const AI_GENERIC_ERROR = "We couldn't write your job post right now. Please try again.";

/** Thrown when the writer answers with its own message (e.g. description too short). */
/** A message from the AI writer to show as-is. status 429 = the visitor's hourly AI limit was reached. */
export class AiWriterMessage extends Error {
  constructor(message: string, readonly status?: number) { super(message); }
}

export const categoriesForAi = () =>
  activeCategories().map((c) => ({ slug: c.slug, name: c.name, subcategories: c.subcategories.map((s) => ({ slug: s.slug, name: s.name })) }));

export async function generateJobPost(description: string, hideSalary = false): Promise<AiJobResult> {
  const { data, error } = await supabase.functions.invoke("ai-job-writer", { body: { description, categories: categoriesForAi(), hide_salary: hideSalary } });
  if (error) {
    let msg: string | undefined;
    const ctx = (error as { context?: unknown }).context;
    if (ctx instanceof Response) {
      try { const j = await ctx.clone().json(); msg = j?.error ?? j?.message; } catch { /* not json */ }
    }
    if (msg) throw new AiWriterMessage(msg, ctx instanceof Response ? ctx.status : undefined);
    throw error;
  }
  if (data?.error) throw new AiWriterMessage(String(data.error));
  return data as AiJobResult;
}

/**
 * Warms the writer function so the employer's first "Generate" isn't a cold start.
 * Result and errors are ignored on purpose - it never affects the form.
 */
export function warmUpJobWriter() {
  void supabase.functions.invoke("ai-job-writer", { body: { action: "ping" } }).catch(() => {});
}

/** Only keep a category/subcategory pair that exists in the config. */
export function validPair(p: Pair | null | undefined): { category: string; sub?: string | undefined } | undefined {
  if (!p?.category_slug || !categoryBySlug(p.category_slug)) return undefined;
  return { category: p.category_slug, sub: subBySlug(p.category_slug, p.subcategory_slug ?? undefined)?.slug };
}

/** Map the AI result to form strings; null → empty. */
export function toFormFields(r: AiJobResult) {
  return {
    title: r.title ?? "",
    description: r.description ?? "",
    job_type: r.employment_type ? labelOf(EMPLOYMENT, r.employment_type) : "",
    work_mode: r.work_arrangement ? labelOf(ARRANGEMENT, r.work_arrangement) : "",
    location: r.city && r.state ? `${r.city}, ${r.state}` : "",
    min: r.salary_min != null ? String(Math.round(r.salary_min)) : "",
    max: r.salary_max != null ? String(Math.round(r.salary_max)) : "",
    period: (r.salary_period ?? "year") as SalaryPeriod,
    notices: (r.notices ?? []).filter((notice): notice is string => typeof notice === "string" && !!notice.trim()),
  };
}

export type RewriteMode = "shorten" | "elaborate" | "polish" | "bullets";

/** Rewrites the editor HTML; throws AiWriterMessage with the writer's own message. */
export async function rewriteDescription(mode: RewriteMode, html: string, hideSalary = false): Promise<string> {
  const { data, error } = await supabase.functions.invoke("ai-job-writer", { body: { action: "rewrite", mode, html, hide_salary: hideSalary } });
  if (error) {
    let msg: string | undefined;
    const ctx = (error as { context?: unknown }).context;
    if (ctx instanceof Response) {
      try { const j = await ctx.clone().json(); msg = j?.error ?? j?.message; } catch { /* not json */ }
    }
    throw new AiWriterMessage(msg ?? "We couldn't rewrite this right now. Please try again.", ctx instanceof Response ? ctx.status : undefined);
  }
  if (data?.error) throw new AiWriterMessage(String(data.error));
  if (typeof data?.html !== "string" || !data.html.trim()) throw new AiWriterMessage("We couldn't rewrite this right now. Please try again.");
  return data.html;
}

/** Pay amounts written in a description, e.g. "$22", "22/hr", "25 per hour", "50k a year". */
const PAY_IN_TEXT = /\$\s?\d|\b\d[\d,.]*\s*k?\s*(?:\/\s*(?:hr|hour|h|wk|week|mo|month|yr|year)\b|(?:per|an?|each)\s+(?:hour|hr|week|month|year|annum)\b)/i;
export function descriptionShowsPay(html: string): boolean {
  return PAY_IN_TEXT.test(html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " "));
}
export const HIDDEN_SALARY_IN_TEXT = "Your description shows pay, but the salary is hidden. Candidates will still see it in the text. Remove it from the description to keep it private.";
