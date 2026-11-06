import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PRESCREEN } from "@/config/prescreen";

const mode = z.enum(["off", "written", "ai"]);
const media = z.enum(["choose", "voice", "video"]);
export const prescreenSchema = z.object({
  mode, media: media.nullable().transform(v => v ?? "choose"), required: z.boolean(), follow_ups: z.boolean(),
  questions: z.array(z.object({ id: z.string().optional(), text: z.string(), required: z.boolean() })),
  allowance: z.number(), used: z.number(), completed: z.number(),
});
export type JobPrescreen = z.infer<typeof prescreenSchema>;
export const prescreenInputSchema = z.object({
  mode, media, required: z.boolean(), follow_ups: z.boolean(),
  questions: z.array(z.object({ text: z.string().trim().min(5).max(300), required: z.boolean() })).max(PRESCREEN.maxQuestions),
}).superRefine((v, ctx) => {
  if (v.mode !== "off" && v.questions.length < 1) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["questions"], message: "Add at least one question." });
});
export type PrescreenInput = z.infer<typeof prescreenInputSchema>;
export const publicPrescreenSchema = z.object({ mode, questions: z.number().default(0), full: z.boolean().default(false) });
export type PublicPrescreen = z.infer<typeof publicPrescreenSchema>;

export async function getJobPrescreen(jobId: string): Promise<JobPrescreen> {
  const { data, error } = await supabase.rpc("employer_get_prescreen", { _job_id: jobId });
  if (error) throw new Error(error.message);
  return prescreenSchema.parse(data);
}
export function prescreenQuery(userId: string, jobId: string) {
  return queryOptions({ queryKey: ["employer", "prescreen", userId, jobId], queryFn: () => getJobPrescreen(jobId) });
}
export async function saveJobPrescreen(jobId: string, input: PrescreenInput) {
  const p = prescreenInputSchema.parse({ ...input, questions: input.mode === "off" ? [] : input.questions });
  const { data, error } = await supabase.rpc("employer_save_prescreen", {
    _job_id: jobId, _mode: p.mode, _media: p.media, _required: p.required, _follow_ups: p.follow_ups, _questions: p.questions,
  });
  if (error) throw new Error(error.message);
  if (data && typeof data === "object" && !Array.isArray(data) && data["ok"] === false) throw new Error(String(data["message"] ?? "Could not save interview questions."));
  return data;
}
export async function suggestQuestions(jobId: string): Promise<string[]> {
  const { data, error } = await supabase.functions.invoke("prescreen-ai", { body: { action: "suggest_questions", job_id: jobId } });
  if (error) {
    const response = error.context;
    if (response instanceof Response) {
      const body = await response.clone().json().catch(() => null);
      if (body?.message) throw new Error(body.message);
    }
    throw new Error(error.message);
  }
  const result = z.object({ ok: z.boolean(), questions: z.array(z.string()).optional(), message: z.string().optional() }).parse(data);
  if (!result.ok) throw new Error(result.message || "Could not suggest questions.");
  return z.array(z.string().trim().min(5).max(300)).min(1).max(PRESCREEN.maxQuestions).parse(result.questions);
}
export async function getPublicPrescreen(jobId: string) {
  const { data, error } = await supabase.rpc("public_job_prescreen", { _job_id: jobId });
  if (error) throw new Error(error.message);
  return publicPrescreenSchema.parse(data ?? { mode: "off" });
}
export function publicPrescreenQuery(jobId: string) {
  return queryOptions({ queryKey: ["public-prescreen", jobId], queryFn: () => getPublicPrescreen(jobId) });
}
export function prescreenBadge(p: Pick<JobPrescreen, "mode" | "completed">) {
  return p.mode === "written" ? "Written questions" : p.mode === "ai" ? `AI interview · ${p.completed} done` : null;
}
export function publicPrescreenText(p: PublicPrescreen) {
  if (p.mode === "off") return null;
  if (p.full) return "Interview spots are full right now; you can still apply.";
  return p.mode === "written" ? `After you apply: ${p.questions} short written questions.` : "After you apply: a short voice or video interview (about 10 minutes).";
}