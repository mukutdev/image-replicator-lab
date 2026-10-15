/** WhatsApp opt-in helpers (mock). The number is a placeholder until the real one is set. */
export const WA_NUMBER = "+1 732 555 0100";
const digits = WA_NUMBER.replace(/\D/g, "");

/** Stable 6-digit join code per candidate. */
export function joinCode(candidateId: string) {
  if (candidateId === "cand_001") return "482913";
  let h = 7;
  for (const ch of candidateId) h = (h * 31 + ch.charCodeAt(0)) % 900000;
  return String(100000 + h);
}

export const waLink = (code: string) => `https://wa.me/${digits}?text=${encodeURIComponent(`JOIN ${code}`)}`;

export type WaStatus = "Not started" | "Waiting" | "Active" | "Paused" | "Stopped";
export const WA_STATUSES: WaStatus[] = ["Not started", "Waiting", "Active", "Paused", "Stopped"];
/** Eligible = can receive alerts right now. */
export const waEligible = (s: WaStatus) => s === "Active";
