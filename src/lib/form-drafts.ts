export const DRAFT_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
export const DRAFT_DEBOUNCE = 500;
export type FormDraft<T> = { timestamp: number; value: T; versions: string[]; checkoutJobId?: string | undefined };
export function readDraft<T>(key: string, now = Date.now()): FormDraft<T> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const draft = JSON.parse(raw) as FormDraft<T>;
    if (!Number.isFinite(draft.timestamp) || now - draft.timestamp > DRAFT_MAX_AGE || draft.timestamp > now || !draft.value) {
      localStorage.removeItem(key); return null;
    }
    return { ...draft, versions: Array.isArray(draft.versions) ? draft.versions.filter((v) => typeof v === "string").slice(-5) : [] };
  } catch { return null; }
}
export function writeDraft<T>(key: string, draft: FormDraft<T>): boolean {
  try { localStorage.setItem(key, JSON.stringify(draft)); return true; } catch { return false; }
}
export function removeDraft(key: string): void {
  try { localStorage.removeItem(key); } catch { /* storage may be blocked */ }
}
export function rememberVersion(versions: string[], previous: string): string[] { return [...versions, previous].slice(-5); }
export function clearPaidPostDraft(userId: string, jobId?: string): void {
  const key = `ja:draft:post-job:${userId}`;
  const draft = readDraft(key);
  if (jobId && draft?.checkoutJobId === jobId) removeDraft(key);
}