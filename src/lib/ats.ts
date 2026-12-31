import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type AtsProvider = "crelate" | "recruiterflow";
export const ATS_PROVIDERS: { id: AtsProvider; name: string; help: string }[] = [
  { id: "crelate", name: "Crelate", help: "In Crelate, an admin creates an API key in Settings." },
  { id: "recruiterflow", name: "Recruiterflow", help: "Ask Recruiterflow support for an API key for your workspace." },
];
export const atsName = (p?: string | null) => ATS_PROVIDERS.find((x) => x.id === p)?.name ?? "your ATS";

export interface AtsStatus {
  connected: boolean;
  provider?: AtsProvider;
  key_hint?: string;
  status?: "ok" | "unverified" | "error" | string;
  status_message?: string | null;
  account_label?: string | null;
  auto_send?: boolean;
  counts?: { sent: number; waiting: number; failed: number };
}
export type AtsLogRow = { id: string; application_id: string; applicant_name: string; job_title: string; status: string; source: string; attempts: number; last_error: string | null; warning: string | null; created_at: string; sent_at: string | null };

const msg = (e: unknown) => (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "That didn't go through. Try again.");
async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase.rpc as unknown as (n: string, a?: Record<string, unknown>) => Promise<{ data: T; error: unknown }>)(name, args);
  if (error) throw new Error(msg(error));
  return data;
}

export const atsStatusQuery = (userId: string) => queryOptions({ queryKey: ["employer", "ats", userId, "status"], queryFn: () => rpc<AtsStatus>("employer_ats_status"), staleTime: 30_000 });
export const atsLinksQuery = (userId: string) => queryOptions({ queryKey: ["employer", "ats", userId, "links"], queryFn: () => rpc<{ job_id: string; title: string; status: string; external_job_id: string | null; external_job_name: string | null }[]>("employer_ats_job_links") });
export type AtsSuggestion = { id: string; name: string };
export type AtsLinkState = { job_id: string; link_source: "auto" | "manual" | null; state: "suggested" | "not_found" | "not_open" | "linked_closed" | null; suggestions: AtsSuggestion[]; checked_at: string | null };
/** Auto-link status per job. Empty (never an error) while the auto-link isn't available, so the screen works as before. */
export const atsLinkStatesQuery = (userId: string) => queryOptions({
  queryKey: ["employer", "ats", userId, "link-states"],
  queryFn: async () => { try { return await rpc<AtsLinkState[]>("employer_ats_link_states"); } catch { return [] as AtsLinkState[]; } },
  staleTime: 60_000,
});
export const atsLogQuery = (userId: string, status: string | null, limit = 50) => queryOptions({ queryKey: ["employer", "ats", userId, "log", status, limit], queryFn: () => rpc<AtsLogRow[]>("employer_ats_log", { _status: status ?? undefined, _limit: limit }) });

export const atsConnect = (provider: AtsProvider, key: string) => rpc<AtsStatus>("employer_ats_connect", { _provider: provider, _api_key: key });
export const atsDisconnect = () => rpc<void>("employer_ats_disconnect");
export const atsSetAuto = (on: boolean) => rpc<void>("employer_ats_set_auto", { _on: on });
export const atsLinkJob = (jobId: string, ext: { id: string; name: string } | null) =>
  rpc<void>("employer_ats_link_job", { _job_id: jobId, _external_job_id: ext?.id ?? null, _external_job_name: ext?.name ?? null });
export const atsSend = (ids: string[]) => rpc<number>("employer_ats_send", { _application_ids: ids.slice(0, ATS_BULK_MAX) });
export const ATS_BULK_MAX = 50;

/** Calls the ats-sync function; returns its own error text when it fails. */
export async function atsSync<T extends { ok?: boolean; error?: string; message?: string }>(action: "test" | "jobs"): Promise<T> {
  const { data, error } = await supabase.functions.invoke("ats-sync", { body: { action } });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    try { const body = ctx ? await ctx.json() : null; if (body?.error || body?.message) return { ok: false, ...body } as T; } catch { /* fall through */ }
    return { ok: false, error: msg(error) } as T;
  }
  return (data ?? { ok: false, error: "No answer from the ATS." }) as T;
}

export function sendToast(n: number, provider?: string | null) {
  return n === 0 ? "Already waiting to be sent" : `Sending ${n} to ${atsName(provider)}`;
}

/** Latest log row per application → chip. */
export function atsChip(row?: Pick<AtsLogRow, "status" | "last_error"> | null): { label: string; tone: "ok" | "wait" | "fail"; tip?: string } | null {
  if (!row) return null;
  if (row.status === "sent") return { label: "In ATS", tone: "ok" };
  if (row.status === "queued" || row.status === "sending") return { label: "Sending…", tone: "wait" };
  if (row.status === "held") return { label: "Waiting · ATS job closed", tone: "wait", ...(row.last_error ? { tip: row.last_error } : {}) };
  if (row.status === "failed") return { label: "ATS failed", tone: "fail", ...(row.last_error ? { tip: row.last_error } : {}) };
  return null;
}
export function latestByApplication(rows: AtsLogRow[] = []) {
  const m = new Map<string, AtsLogRow>();
  for (const r of rows) { const p = m.get(r.application_id); if (!p || p.created_at < r.created_at) m.set(r.application_id, r); }
  return m;
}
