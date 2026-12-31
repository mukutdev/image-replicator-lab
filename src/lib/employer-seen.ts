import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const n = z.number().int().nonnegative().catch(0);
const attentionSchema = z.object({
  new_applicants: n, screenings_ready: n, waiting_7_days: n,
  unread_messages: n, jobs_need_changes: n, drafts_waiting_payment: n, jobs_expiring_soon: n, ats_needs_link: n,
}).partial().transform((a) => ({
  new_applicants: a.new_applicants ?? 0, screenings_ready: a.screenings_ready ?? 0, waiting_7_days: a.waiting_7_days ?? 0,
  unread_messages: a.unread_messages ?? 0, jobs_need_changes: a.jobs_need_changes ?? 0, drafts_waiting_payment: a.drafts_waiting_payment ?? 0,
  jobs_expiring_soon: a.jobs_expiring_soon ?? 0, ats_needs_link: a.ats_needs_link ?? 0,
}));
export type EmployerAttention = z.infer<typeof attentionSchema>;

export async function getEmployerAttention(): Promise<EmployerAttention> {
  const { data, error } = await supabase.rpc("employer_attention");
  if (error) throw new Error(error.message);
  return attentionSchema.parse(data ?? {});
}
/** Under ["employer"], so every applicant/stage invalidation also refreshes it. */
export const employerAttentionQuery = (userId: string) =>
  queryOptions({ queryKey: ["employer", "attention", userId], queryFn: getEmployerAttention, staleTime: 15_000, refetchOnWindowFocus: true });

export const attentionTotal = (a: EmployerAttention) => Object.values(a).reduce((s, v) => s + v, 0);

export type SeenKind = "application" | "screening";
export async function markSeen(kind: SeenKind, ids: string[]) {
  const clean = [...new Set(ids)].filter((id) => z.string().uuid().safeParse(id).success);
  if (!clean.length) return 0;
  const { data, error } = await supabase.rpc("employer_mark_seen", { _kind: kind, _ids: clean });
  if (error) throw new Error(error.message);
  return data ?? 0;
}

/** Ids this company already opened (RLS limits rows to the company). */
export async function getSeenIds(kind: SeenKind): Promise<string[]> {
  const { data, error } = await supabase.from("employer_seen").select("ref_id").eq("kind", kind);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => r.ref_id);
}
export const seenIdsQuery = (userId: string, kind: SeenKind) =>
  queryOptions({ queryKey: ["employer", "seen", userId, kind], queryFn: () => getSeenIds(kind), staleTime: 30_000, select: (ids: string[]) => new Set(ids) });

/** Unopened = not in the seen set. Unknown set (loading) → nothing marked new. */
export const unseen = <T,>(items: T[], idOf: (t: T) => string, seen: Set<string> | undefined) => (seen ? items.filter((t) => !seen.has(idOf(t))) : []);

/** Records that the company opened this applicant, so the job seeker sees "Viewed by employer". Best-effort; first view only. */
export async function markApplicationViewed(id: string) {
  if (!z.string().uuid().safeParse(id).success) return;
  const { error } = await supabase.rpc("employer_mark_viewed" as never, { _application_id: id } as never);
  if (error) throw new Error(error.message);
}
