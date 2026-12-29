import { z } from "zod";

/** Saved signed-out applications waiting for their email code. Holds only ids, claim token, job title and email — never files. */
export const QUICK_APPLY_KEY = "ja_quick_apply";
export const QUICK_APPLY_MAX = 10;
export const QUICK_APPLY_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const QUICK_APPLY_MAX_BYTES = 5 * 1024 * 1024;

const entrySchema = z.object({ pending_id: z.string().min(1), claim: z.string().min(1), job_id: z.string().min(1), job_title: z.string(), email: z.string(), saved_at: z.number() });
export type QuickApplyEntry = z.infer<typeof entrySchema>;
export type QuickApplyStatus = "applied" | "already_applied" | "closed" | "expired" | "email_mismatch" | "not_found";
export interface QuickApplyResult { pending_id: string; status: QuickApplyStatus; application_id?: string | null; job_id?: string | null }

const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Drops broken and week-old entries and keeps the newest 10. */
export function pruneEntries(raw: unknown, now = Date.now()): QuickApplyEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap(item => { const p = entrySchema.safeParse(item); return p.success ? [p.data] : []; })
    .filter(e => now - e.saved_at < QUICK_APPLY_TTL_MS && e.saved_at <= now + 60_000)
    .sort((a, b) => b.saved_at - a.saved_at).slice(0, QUICK_APPLY_MAX);
}

export function readEntries(now = Date.now()): QuickApplyEntry[] {
  try { return pruneEntries(JSON.parse(localStorage.getItem(QUICK_APPLY_KEY) ?? "[]"), now); } catch { return []; }
}
function writeEntries(list: QuickApplyEntry[]) {
  try { if (list.length) localStorage.setItem(QUICK_APPLY_KEY, JSON.stringify(list)); else localStorage.removeItem(QUICK_APPLY_KEY); } catch { /* storage unavailable */ }
}
export function addEntryTo(list: QuickApplyEntry[], entry: QuickApplyEntry, now = Date.now()) {
  return pruneEntries([entry, ...list.filter(e => e.pending_id !== entry.pending_id)], now);
}
export function saveEntry(entry: QuickApplyEntry) { writeEntries(addEntryTo(readEntries(), entry)); }
export const entriesForEmail = (list: QuickApplyEntry[], email: string) => list.filter(e => sameEmail(e.email, email));
export const entryForJob = (list: QuickApplyEntry[], jobId: string) => list.find(e => e.job_id === jobId);

/** Every answer except another account's entry (email_mismatch / not_found) removes the saved entry. */
export const FINAL_STATUSES: ReadonlySet<QuickApplyStatus> = new Set(["applied", "already_applied", "closed", "expired"]);
export function remainingAfter(list: QuickApplyEntry[], results: QuickApplyResult[]) {
  const done = new Set(results.filter(r => FINAL_STATUSES.has(r.status)).map(r => r.pending_id));
  return list.filter(e => !done.has(e.pending_id));
}
export const QUICK_APPLY_MESSAGE: Partial<Record<QuickApplyStatus, string>> = {
  already_applied: "You already applied to this job.",
  closed: "This job closed before your application could be sent.",
  expired: "This saved application expired. Please apply again.",
};

export function validateResumeFile(file: { name: string; size: number }): string | null {
  if (!/\.(pdf|docx)$/i.test(file.name)) return "Please upload a PDF or Word (.docx) file.";
  if (file.size > QUICK_APPLY_MAX_BYTES) return "Your resume must be 5 MB or smaller.";
  return null;
}
export const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
/** Aron #6: a full name is at least two words, letters only (hyphen, apostrophe and dot allowed inside a word). */
export const validFullName = (v: string) => /^\p{L}[\p{L}\p{M}'’.-]*(?:\s+\p{L}[\p{L}\p{M}'’.-]*)+$/u.test(v.trim());
export const FULL_NAME_ERROR = "Enter your first and last name, letters only (for example Sarah Cohen).";

export async function fileToBase64(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let bin = ""; const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) bin += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(bin);
}

async function invokeQuickApply(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data, error } = await supabase.functions.invoke("quick-apply", { body });
  if (error) {
    let msg: string | undefined;
    const ctx = (error as { context?: unknown }).context;
    if (ctx instanceof Response) { try { const j = await ctx.clone().json(); msg = j?.error ?? j?.message; } catch { /* not json */ } }
    throw new Error(msg || "We couldn't send your application. Please try again.");
  }
  if (data?.error) throw new Error(String(data.error));
  return (data ?? {}) as Record<string, unknown>;
}

export async function startQuickApply(input: { job_id: string; full_name: string; email: string; phone: string; note: string; share_contact: boolean; file: File }) {
  const file_base64 = await fileToBase64(input.file);
  const { file, ...rest } = input;
  const data = await invokeQuickApply({ action: "start", ...rest, file_name: file.name, file_base64 });
  const pending_id = String(data["pending_id"] ?? ""), claim = String(data["claim"] ?? "");
  if (!pending_id || !claim) throw new Error("We couldn't send your application. Please try again.");
  return { pending_id, claim };
}

let inflight: Promise<{ results: QuickApplyResult[]; entries: QuickApplyEntry[] }> | null = null;
/** Sends every saved entry for this email once; concurrent callers share the same request. */
export function completeQuickApply(email: string) {
  if (inflight) return inflight;
  const entries = entriesForEmail(readEntries(), email);
  if (!entries.length) return Promise.resolve({ results: [], entries: [] });
  inflight = (async () => {
    try {
      const data = await invokeQuickApply({ action: "complete", items: entries.map(e => ({ pending_id: e.pending_id, claim: e.claim })) });
      const results = (Array.isArray(data["results"]) ? data["results"] : []) as QuickApplyResult[];
      writeEntries(remainingAfter(readEntries(), results));
      return { results, entries };
    } finally { inflight = null; }
  })();
  return inflight;
}

/** True while the apply sheet is showing its own result, so the background sender stays quiet. */
export const quickApplyInline = { active: false };

export async function sendQuickApplyCode(email: string, fullName: string) {
  const { supabase } = await import("@/integrations/supabase/client");
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, data: { full_name: fullName.trim() } } });
  if (error) throw error;
}
