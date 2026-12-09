import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

const str = z.string().nullish().transform((v) => v ?? "");
const strList = z.array(z.string()).nullish().transform((v) => v ?? []);

export const experienceSchema = z.object({
  title: str, company: str, location: str, start: str, end: str,
  current: z.boolean().nullish().transform((v) => !!v),
  bullets: strList,
});
export const educationSchema = z.object({ school: str, degree: str, field: str, start: str, end: str, notes: str });

export const contentSchema = z.object({
  name: str, headline: str, email: str, phone: str, location: str,
  links: strList, summary: str,
  experience: z.array(experienceSchema).nullish().transform((v) => v ?? []),
  education: z.array(educationSchema).nullish().transform((v) => v ?? []),
  skills: strList, languages: strList, certifications: strList,
  template: z.enum(["classic", "modern", "executive"]).catch("classic"),
  accent: z.union([z.enum(["blue", "teal", "green", "navy", "burgundy", "charcoal"]), z.string().regex(/^#[0-9a-fA-F]{6}$/)]).catch("blue"),
  font: z.enum(["helvetica", "times", "inter", "lato", "merriweather", "source-serif"]).nullable().catch(null),
  fit_one_page: z.boolean().catch(true),
});
export type ResumeContent = z.infer<typeof contentSchema>;
export type ResumeJob = ResumeContent["experience"][number];
export type ResumeSchool = ResumeContent["education"][number];

export const builderSchema = z.object({
  saved: z.boolean().nullish().transform((v) => !!v),
  content: contentSchema.nullish().transform((v) => v ?? emptyContent()),
  pdf_ready: z.boolean().nullish().transform((v) => !!v),
  pdf_at: z.string().nullish().transform((v) => v ?? null),
  updated_at: z.string().nullish().transform((v) => v ?? null),
  is_profile_resume: z.boolean().nullish().transform((v) => !!v),
  from_upload: z.boolean().nullish().transform((v) => !!v),
  ai_left: z.number().nullish().transform((v) => v ?? null),
});
export type ResumeBuilder = z.infer<typeof builderSchema>;

export const SUMMARY_MAX = 1500;
export const BULLET_MAX = 300;
export const MAX_JOBS = 10;
export const MAX_LINKS = 3;

export function emptyContent(): ResumeContent {
  return { name: "", headline: "", email: "", phone: "", location: "", links: [], summary: "", experience: [], education: [], skills: [], languages: [], certifications: [], template: "classic", accent: "blue", font: null, fit_one_page: true };
}
export const emptyJob = (): ResumeJob => ({ title: "", company: "", location: "", start: "", end: "", current: false, bullets: [] });
export const emptySchool = (): ResumeSchool => ({ school: "", degree: "", field: "", start: "", end: "", notes: "" });

/** Which first screen to show. */
export function startMode(b: Pick<ResumeBuilder, "saved" | "content" | "from_upload">): "choose" | "upload" | "editor" {
  if (b.saved) return "editor";
  const empty = b.content.experience.length === 0 && !b.content.summary.trim();
  if (!empty) return b.from_upload ? "upload" : "editor";
  return b.from_upload ? "upload" : "choose";
}

/** True for "" or "YYYY-MM" (what a month picker can show). */
export const isMonthValue = (v: string) => v === "" || /^\d{4}-\d{2}$/.test(v);

/**
 * Typed dates (Aron Dec 9: the month picker is hard on phones). "03/2021", "3-2021" or "3 2021" are stored as "2021-03";
 * anything else ("2021", "Summer 2019") is kept as typed text. Stored "2021-03" shows as "03/2021".
 */
export function typedMonthToValue(t: string): string {
  const v = t.trim();
  const m = v.match(/^(\d{1,2})\s*[/.\- ]\s*(\d{4})$/);
  if (m) { const mm = Number(m[1]); if (mm >= 1 && mm <= 12) return `${m[2]}-${String(mm).padStart(2, "0")}`; }
  return v;
}
export const monthValueToTyped = (v: string) => (/^\d{4}-\d{2}$/.test(v) ? `${v.slice(5, 7)}/${v.slice(0, 4)}` : v);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function formatResumeDate(d: string): string {
  const m = /^(\d{4})(?:-(\d{2}))?$/.exec(d.trim());
  if (!m) return d.trim();
  const mi = m[2] ? Number(m[2]) - 1 : -1;
  return mi >= 0 && mi < 12 ? `${MONTHS[mi]} ${m[1]}` : (m[1] ?? "");
}
export function formatRange(start: string, end: string, current: boolean): string {
  const s = formatResumeDate(start);
  const e = current ? "Present" : formatResumeDate(end);
  return s && e ? `${s} – ${e}` : s || e;
}

/** "near" when 90%+ of the limit is used, "over" past the limit. */
export function charState(len: number, max: number): "ok" | "near" | "over" {
  return len > max ? "over" : len >= max * 0.9 ? "near" : "ok";
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = list.slice();
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it as T);
  return next;
}

export const resumeBuilderQuery = (userId: string | undefined) => queryOptions({
  queryKey: ["resume-builder", userId],
  enabled: !!userId,
  staleTime: 0,
  queryFn: async () => {
    const { data, error } = await supabase.rpc("my_resume_builder");
    if (error) throw new Error(error.message);
    return builderSchema.parse(data ?? {});
  },
});

export async function saveResume(content: ResumeContent) {
  const { data, error } = await supabase.rpc("save_resume_builder", { _content: content as unknown as Json });
  if (error) throw new Error(error.message);
  const d = (data ?? {}) as { ok?: boolean; message?: string; content?: unknown; updated_at?: string };
  if (d.ok === false) throw new Error(d.message ?? "Couldn't save. Please try again.");
  return { content: contentSchema.parse(d.content ?? content), updated_at: d.updated_at ?? new Date().toISOString() };
}

async function invokeErrorMessage(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response } | null)?.context;
  if (ctx && typeof ctx.clone === "function") {
    try {
      const body = (await ctx.clone().json()) as { message?: string; error?: string };
      const message = body.message ?? body.error;
      if (message) return message;
    } catch { /* ignore */ }
  }
  const msg = (error as { message?: string } | null)?.message;
  return msg && msg !== "Edge Function returned a non-2xx status code" ? msg : "Something went wrong. Please try again.";
}

async function callBuilder<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("resume-builder", { body });
  if (error) throw Object.assign(new Error(await invokeErrorMessage(error)), { status: (error as { context?: Response }).context?.status });
  const d = (data ?? {}) as { ok?: boolean; message?: string };
  if (d.ok === false) throw new Error(d.message ?? "Something went wrong. Please try again.");
  return data as T;
}

export interface DraftAnswers {
  target_title: string; location: string; about: string;
  /** Dec 9: name typed on step 1 ("Let's start with you"); empty = the name on the account. */
  full_name?: string;
  jobs: { title: string; company: string; location: string; start: string; end: string; current: boolean; notes: string }[];
  education: { school: string; degree: string; field: string; end: string }[];
  skills: string; languages: string; certifications: string;
  /** Dec 6: optional writing style (up to 3 voices), length and extra context (volunteer work, a gap, a career change). */
  tone?: ResumeTone[]; detail?: ResumeDetail; extra?: string;
}
export const RESUME_TONES = [
  { id: "professional", label: "Professional" }, { id: "confident", label: "Confident" }, { id: "results", label: "Results-driven" },
  { id: "leadership", label: "Leadership" }, { id: "technical", label: "Technical" }, { id: "warm", label: "Warm" },
] as const;
export type ResumeTone = (typeof RESUME_TONES)[number]["id"];
export const RESUME_DETAILS = [{ id: "concise", label: "Short" }, { id: "balanced", label: "Balanced" }, { id: "detailed", label: "Detailed" }] as const;
export type ResumeDetail = (typeof RESUME_DETAILS)[number]["id"];
/** Adds or removes a voice, keeping at most 3. */
export function toggleTone(list: ResumeTone[] | undefined, id: ResumeTone): ResumeTone[] {
  const cur = list ?? [];
  if (cur.includes(id)) return cur.filter((t) => t !== id);
  return cur.length >= 3 ? cur : [...cur, id];
}

export async function draftResume(answers: DraftAnswers) {
  const d = await callBuilder<{ content: unknown; ai_left?: number }>({ action: "draft", answers });
  return { content: contentSchema.parse(d.content ?? {}), ai_left: typeof d.ai_left === "number" ? d.ai_left : null };
}

export type ImproveTarget = "all" | "summary" | "headline" | "skills" | "experience";
export async function improveResume(target: ImproveTarget, content: ResumeContent, index?: number) {
  const d = await callBuilder<{ content: unknown; tips?: string[]; ai_left?: number; cached?: boolean }>({ action: "improve", target, content, ...(index != null ? { index } : {}) });
  return {
    content: contentSchema.parse(d.content ?? content),
    tips: Array.isArray(d.tips) ? d.tips.filter((t) => typeof t === "string") : [],
    ai_left: typeof d.ai_left === "number" ? d.ai_left : null,
    cached: d.cached === true,
  };
}

export async function exportResumePdf(useAsProfile: boolean) {
  return callBuilder<{ url: string; file_name?: string; is_profile_resume?: boolean; dropped_characters?: number | boolean; ai_left?: number }>({ action: "export_pdf", use_as_profile: useAsProfile });
}

export const pdfPreviewSchema = z.object({ pdf_base64: z.string().min(1), pages: z.number().int().min(1), scale: z.number().positive(), dropped_characters: z.boolean() });
export type ResumePdfPreview = z.infer<typeof pdfPreviewSchema>;
export async function previewResumePdf(content: ResumeContent): Promise<ResumePdfPreview> {
  return pdfPreviewSchema.parse(await callBuilder({ action: "preview_pdf", content }));
}

export const ACCENT_HEX = { blue: "#1D4ED8", teal: "#0F766E", green: "#15803D", navy: "#1E3A8A", burgundy: "#9F1239", charcoal: "#334155" } as const;
export function accentHex(accent: ResumeContent["accent"]) {
  const original = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_HEX[accent as keyof typeof ACCENT_HEX] ?? ACCENT_HEX.blue;
  let rgb = [1, 3, 5].map((i) => parseInt(original.slice(i, i + 2), 16));
  for (let i = 0; i < 20; i++) {
    const linear = rgb.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    const luminance = (linear[0] ?? 0) * 0.2126 + (linear[1] ?? 0) * 0.7152 + (linear[2] ?? 0) * 0.0722;
    if (1.05 / (luminance + 0.05) >= 3) break;
    rgb = rgb.map((v) => Math.round(v * 0.9));
  }
  const hex = `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
  return { hex, darkened: hex.toLowerCase() !== original.toLowerCase() };
}

export const previewDesignKey = (c: ResumeContent) => JSON.stringify([c.template, c.font, c.accent, c.fit_one_page]);
export function pdfPageStatus(pages: number, scale: number, fit: boolean) {
  if (pages === 1) return scale < 1 ? `Fits on 1 page · text at ${Math.round(scale * 100)}%` : "1 page";
  return `${pages} pages${fit ? " · Too long for one page. Shorten a few lines, or turn off Fit on one page." : ""}`;
}
