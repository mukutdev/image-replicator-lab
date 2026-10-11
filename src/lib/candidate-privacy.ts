import { useSyncExternalStore } from "react";

/** Mock: pool candidates who turned off "Allow employers to see my phone and email". */
const messagesOnlyIds = new Set(["c2", "c5", "c8"]);
export const hidesContact = (c: { id: string }) => messagesOnlyIds.has(c.id);

// The signed-in candidate's own switch (in memory, resets on reload).
let shareContact = true;
const subs = new Set<() => void>();
export function setShareContact(v: boolean) { shareContact = v; subs.forEach((f) => f()); }
export function useShareContact() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => shareContact, () => true);
}
