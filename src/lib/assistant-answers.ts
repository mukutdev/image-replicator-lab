import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * "Ask JobsAnytime" approved answers (public.assistant_answers) and the log of questions it couldn't answer
 * (public.assistant_unanswered). The chat only ever shows these approved texts; admins edit them at /admin/assistant.
 * Query keys start with "admin-assistant" (user-scoped, not persisted).
 */
const answerSchema = z.object({
  n: z.number(), question: z.string(), answer: z.string(), link_label: z.string().nullable(), link_to: z.string().nullable(),
  cards: z.record(z.string(), z.unknown()).nullable(), needs_confirm: z.boolean(), enabled: z.boolean(), updated_at: z.string().nullable().optional(),
});
export type AssistantAnswer = z.infer<typeof answerSchema>;
const missSchema = z.object({ question: z.string(), page: z.string().nullable(), reason: z.string().nullable(), created_at: z.string() });
export type AssistantMiss = z.infer<typeof missSchema>;
const dataSchema = z.object({ answers: z.array(answerSchema).default([]), unanswered: z.array(missSchema).default([]) });

type Res = Promise<{ data: unknown; error: { message: string } | null }>;
const db = () => supabase as unknown as { rpc: (fn: string, args?: Record<string, unknown>) => Res };

export const adminAssistantQuery = (userId: string) => queryOptions({
  queryKey: ["admin-assistant", userId],
  queryFn: async () => {
    const { data, error } = await db().rpc("admin_assistant_answers");
    if (error) throw new Error(error.message);
    return dataSchema.parse(data ?? {});
  },
});

/** Link targets must be a page on this site ("/jobs?type=part_time"), never an outside address. */
export function validAssistantLink(to: string) {
  const v = to.trim();
  return v === "" || (/^\/(?!\/)/.test(v) && !/\s/.test(v));
}

export async function saveAssistantAnswer(a: Pick<AssistantAnswer, "n" | "question" | "answer" | "link_label" | "link_to" | "enabled" | "needs_confirm">) {
  if (!a.question.trim() || !a.answer.trim()) throw new Error("Question and answer can't be empty.");
  if (!validAssistantLink(a.link_to ?? "")) throw new Error("The link must be a page on this site, starting with /.");
  const { error } = await db().rpc("admin_save_assistant_answer", {
    _n: a.n, _question: a.question.trim(), _answer: a.answer.trim(), _link_label: a.link_label?.trim() || null, _link_to: a.link_to?.trim() || null,
    _enabled: a.enabled, _needs_confirm: a.needs_confirm,
  });
  if (error) throw new Error(error.message);
}
