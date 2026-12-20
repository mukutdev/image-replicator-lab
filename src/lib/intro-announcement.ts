export const INTRO_DISMISS_KEY = "ja:intro-announcement:until";
export const INTRO_DISMISS_MS = 7 * 24 * 60 * 60 * 1000;
type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

export function introPublicPath(path: string): boolean {
  return !/^\/(employer|candidate|admin)(\/|$)/.test(path);
}

export function introDismissed(storage: Storage, now: number): boolean {
  try {
    const until = Number(storage.getItem(INTRO_DISMISS_KEY));
    return Number.isFinite(until) && until > now && until <= now + INTRO_DISMISS_MS;
  } catch { return false; }
}

export function dismissIntro(storage: Storage, now: number): void {
  try { storage.setItem(INTRO_DISMISS_KEY, String(now + INTRO_DISMISS_MS)); } catch { /* The bar still closes for this visit. */ }
}
