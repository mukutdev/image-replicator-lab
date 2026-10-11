import { useSyncExternalStore } from "react";
import { auditSeed, type AuditEntry } from "@/mocks/admin-moderation";

/** Client-side, append-only audit log. Entries can be added but never edited or deleted. */
export const CURRENT_ADMIN = "Avi Stern";

let entries: AuditEntry[] = [...auditSeed];
const listeners = new Set<() => void>();

function stamp(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function logAction(action: string, target_type: AuditEntry["target_type"], target: string, reason = "") {
  entries = [{ id: `au_${Date.now()}_${entries.length}`, at: stamp(), admin: CURRENT_ADMIN, action, target_type, target, reason }, ...entries];
  listeners.forEach((l) => l());
}

export function useAuditLog(): readonly AuditEntry[] {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => entries,
    () => auditSeed,
  );
}
