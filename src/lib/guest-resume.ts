import type { DraftAnswers } from "@/lib/resume-builder";

/** C3: guided-resume answers typed before sign-up. Kept in this browser for 24 hours, read once after sign-up, then removed. Text only. */
const KEY = "ja:guest-resume:v1";
const TTL = 24 * 60 * 60 * 1000;

export function saveGuestResumeAnswers(a: DraftAnswers) {
  try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), a })); } catch { /* storage off: they answer again after sign-up */ }
}

export function hasGuestResumeAnswers(): boolean {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null"); return !!v && Date.now() - Number(v.at) < TTL; } catch { return false; }
}

/** Returns the saved answers once and clears them. */
export function takeGuestResumeAnswers(): DraftAnswers | null {
  try {
    const raw = localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
    const v = raw ? JSON.parse(raw) : null;
    if (!v || Date.now() - Number(v.at) >= TTL || typeof v.a !== "object" || !Array.isArray(v.a?.jobs)) return null;
    return v.a as DraftAnswers;
  } catch { return null; }
}
