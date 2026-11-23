/** "Who are you?" homepage prompt: shown once per visitor, never to signed-in users. */
export const WHO_KEY = "ja_who_v1";
export const WHO_SCROLL_RATIO = 0.5;

export type WhoChoice = "seeker" | "hire" | "recruiter";
export const WHO_CHOICES: ReadonlyArray<{ id: WhoChoice; label: string; hint: string }> = [
  { id: "seeker", label: "Looking for a job", hint: "Upload a resume, browse jobs and get alerts." },
  { id: "hire", label: "Looking to hire", hint: "Post a job free and review real applicants." },
  { id: "recruiter", label: "A Recruiter", hint: "Hire for your clients with an agency account." },
];

export function whoSeen(storage: Pick<Storage, "getItem"> | undefined = safeStorage()): boolean {
  try { return !!storage?.getItem(WHO_KEY); } catch { return true; }
}
export function markWhoSeen(storage: Pick<Storage, "setItem"> | undefined = safeStorage()) {
  try { storage?.setItem(WHO_KEY, String(Date.now())); } catch { /* storage unavailable */ }
}
/** How far down the page the visitor is, 0–1. */
export function scrollRatio(scrollY: number, scrollHeight: number, viewportHeight: number) {
  const room = scrollHeight - viewportHeight;
  return room <= 0 ? 0 : Math.min(1, Math.max(0, scrollY / room));
}
export function shouldShowWho(o: { known: boolean; signedIn: boolean; seen: boolean; ratio: number }) {
  return o.known && !o.signedIn && !o.seen && o.ratio >= WHO_SCROLL_RATIO;
}
function safeStorage(): Storage | undefined {
  try { return typeof window === "undefined" ? undefined : window.localStorage; } catch { return undefined; }
}
