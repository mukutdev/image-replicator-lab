import { useSyncExternalStore } from "react";

// Shared "which jobs to send" preferences — used by Job alerts and WhatsApp alerts.
// In-memory only; resets on reload (UI-only project).

export type AlertPrefs = {
  cats: { category: string; sub?: string | undefined }[];
  locs: string[]; // market slugs
};

let prefs: AlertPrefs = {
  cats: [{ category: "retail-showroom-sales" }],
  locs: ["lakewood-nj"],
};

const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}

export function getAlertPrefs(): AlertPrefs {
  return prefs;
}

export function setAlertCats(cats: AlertPrefs["cats"]) {
  prefs = { ...prefs, cats };
  emit();
}

export function setAlertLocs(locs: string[]) {
  prefs = { ...prefs, locs };
  emit();
}

export function useAlertPrefs(): AlertPrefs {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getAlertPrefs,
  );
}
