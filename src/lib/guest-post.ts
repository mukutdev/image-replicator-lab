/** Public "/post-a-job" draft: autosaved on this device, moved to the employer's own draft after sign-in. */
export const GUEST_DRAFT_KEY = "ja:draft:post-job:guest";
export const employerDraftKey = (userId: string) => `ja:draft:post-job:${userId}`;
export const GUEST_RETURN = { to: "/employer/jobs/new", search: { from: "guest" } } as const;
export const GUEST_RETURN_PATH = "/employer/jobs/new?from=guest";
export const GUEST_SAVED_NOTE = "Your job is saved — sign in to post it.";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
function local(): Store | undefined {
  try { return typeof window === "undefined" ? undefined : window.localStorage; } catch { return undefined; }
}

export function hasGuestDraft(storage: Store | undefined = local()) {
  try { return !!storage?.getItem(GUEST_DRAFT_KEY); } catch { return false; }
}

/**
 * Copies the guest draft into the signed-in employer's draft key. The guest copy is removed only after the
 * write succeeded, so a failure never loses the job. Returns true when a draft was moved.
 */
export function adoptGuestDraft(userId: string, storage: Store | undefined = local()): boolean {
  try {
    const raw = storage?.getItem(GUEST_DRAFT_KEY);
    if (!raw || !storage) return false;
    storage.setItem(employerDraftKey(userId), raw);
    if (storage.getItem(employerDraftKey(userId)) !== raw) return false;
    storage.removeItem(GUEST_DRAFT_KEY);
    return true;
  } catch { return false; }
}

/** Where a signed-in account goes after signing in from a saved guest job, or undefined to use the normal page. */
export function guestContinueTarget(o: { guestDraft: boolean; employer: boolean; needsCompany: boolean }) {
  if (!o.guestDraft || !o.employer) return undefined;
  return o.needsCompany ? "/setup-company" : GUEST_RETURN_PATH;
}
