import type { AlertTarget } from "@/lib/db/alerts";

/** Audit R3 p.4: the last kind of job a signed-out visitor opened, for the "Get new Bookkeeper jobs in Brooklyn" bar. Category/area slugs only, this browser only. */
const KEY = "ja:browse:v1";
const DISMISS = "ja:browse-bar-off:v1";

const ok = (s: unknown) => typeof s === "string" && /^[a-z0-9-]{1,80}$/.test(s);

export function rememberBrowse(t: AlertTarget) {
  if (!ok(t.categorySlug) && !ok(t.marketSlug)) return;
  try { localStorage.setItem(KEY, JSON.stringify({ c: ok(t.categorySlug) ? t.categorySlug : null, s: ok(t.subcategorySlug) ? t.subcategorySlug : null, m: ok(t.marketSlug) ? t.marketSlug : null })); } catch { /* storage off */ }
}

export function lastBrowse(): AlertTarget | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!v) return null;
    const t: AlertTarget = { categorySlug: ok(v.c) ? v.c : undefined, subcategorySlug: ok(v.s) ? v.s : undefined, marketSlug: ok(v.m) ? v.m : undefined };
    return t.categorySlug || t.marketSlug ? t : null;
  } catch { return null; }
}

const keyOf = (t: AlertTarget) => `${t.categorySlug ?? ""}|${t.subcategorySlug ?? ""}|${t.marketSlug ?? ""}`;
export function browseBarDismissed(t: AlertTarget): boolean {
  try { return localStorage.getItem(DISMISS) === keyOf(t); } catch { return true; }
}
export function dismissBrowseBar(t: AlertTarget) {
  try { localStorage.setItem(DISMISS, keyOf(t)); } catch { /* storage off */ }
}
