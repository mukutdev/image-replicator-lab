import { useSyncExternalStore } from "react";

/**
 * The one place that decides where "Post a job" / "Looking to hire" goes.
 * startHiring() sends the visitor to the job form (HiringPromptHost in PublicLayout; the old "How many employees?" prompt was removed Dec 5),
 * remembers the answer on this device, then goes to the job form.
 */
export const HIRING_PATH = "/employer/jobs/new" as const;
export const GUEST_POST_PATH = "/post-a-job" as const;
export const HEADCOUNT_KEY = "ja_hiring_headcount";
export const HEADCOUNT_CHOICES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

/** Signed-in accounts keep today's employer form (employer-only rules apply there); visitors get the public form. */
export function hiringDestination(roles: readonly string[] | undefined): typeof HIRING_PATH | typeof GUEST_POST_PATH {
  return roles && roles.length ? HIRING_PATH : GUEST_POST_PATH;
}

/** A stored headcount is a whole number from 1 to 10; anything else is ignored. */
export function parseHeadcount(raw: unknown): number | undefined {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && /^\d{1,2}$/.test(raw) ? Number(raw) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 10 ? n : undefined;
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
function local(): Store | undefined {
  try { return typeof window === "undefined" ? undefined : window.localStorage; } catch { return undefined; }
}
/** Skip (null) saves nothing. */
export function saveHeadcount(n: number | null, storage: Store | undefined = local()) {
  const v = n == null ? undefined : parseHeadcount(n);
  if (v === undefined) return;
  try { storage?.setItem(HEADCOUNT_KEY, String(v)); } catch { /* storage unavailable */ }
}
export function readHeadcount(storage: Store | undefined = local()) {
  try { return parseHeadcount(storage?.getItem(HEADCOUNT_KEY)); } catch { return undefined; }
}
export function clearHeadcount(storage: Store | undefined = local()) {
  try { storage?.removeItem(HEADCOUNT_KEY); } catch { /* storage unavailable */ }
}

/* ---- prompt state (tiny external store so any public button can open it) ---- */
let open = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
/** Opens the headcount prompt; the host then sends the visitor to the right form. */
export function startHiring() { open = true; emit(); }
export function closeHiringPrompt() { open = false; emit(); }
export function useHiringPromptOpen() {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => open, () => false);
}
