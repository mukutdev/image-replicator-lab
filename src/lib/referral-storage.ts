export const REFERRAL_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
export const validReferralCode = (code: unknown): code is string => typeof code === "string" && /^[A-Za-z0-9]{6,16}$/.test(code);
export function referralLink(origin: string, slug: string, code: string) {
  if (!validReferralCode(code)) throw new Error("Invalid referral link.");
  return `${origin.replace(/\/$/, "")}/jobs/${encodeURIComponent(slug)}?ref=${code}`;
}
export function saveReferral(jobId: string, code: unknown, now = Date.now()) {
  if (!validReferralCode(code)) return;
  try { localStorage.setItem(`ja_ref_${jobId}`, JSON.stringify({ code, savedAt: now })); } catch { /* Storage is optional. */ }
}
export function readReferral(jobId: string, now = Date.now()): string | undefined {
  try {
    const raw = localStorage.getItem(`ja_ref_${jobId}`);
    if (!raw) return;
    const value = JSON.parse(raw);
    if (validReferralCode(value.code) && typeof value.savedAt === "number" && value.savedAt <= now && now - value.savedAt <= REFERRAL_MAX_AGE) return value.code;
    removeReferral(jobId);
  } catch { /* Storage is optional. */ }
  return undefined;
}
export function removeReferral(jobId: string) { try { localStorage.removeItem(`ja_ref_${jobId}`); } catch { /* Storage is optional. */ } }
export function bonusError(value: string, minimum: number): string | undefined {
  if (!value.trim()) return;
  return !Number.isFinite(Number(value)) || Number(value) < minimum ? `Minimum referral bonus is $${minimum}.` : undefined;
}
export const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const validPaidDate = (date: string, today = localToday()) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today && !Number.isNaN(new Date(`${date}T00:00:00`).getTime());
/** C35: count a referral-link visit once per browser per link per day (best effort; never blocks the page). */
export function shouldCountReferralClick(code: unknown, now = Date.now()): code is string {
  if (!validReferralCode(code)) return false;
  const key = `ja_refclick_${code}`;
  const day = new Date(now).toISOString().slice(0, 10);
  try { if (localStorage.getItem(key) === day) return false; localStorage.setItem(key, day); } catch { /* Storage is optional. */ }
  return true;
}
