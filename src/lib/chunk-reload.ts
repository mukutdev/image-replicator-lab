/**
 * After the site is published, a tab that was opened before still has the old page code.
 * Opening another page then asks for an old code file that no longer exists, and the page
 * fails with "This page didn't load". These helpers spot that case and reload the tab once,
 * which loads the new code. (Seen Dec 6: candidate dashboard right after a publish.)
 */
const KEY = "ja:chunk-reload-at";
const PATTERN = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Loading (CSS )?chunk|ChunkLoadError|Unable to preload CSS|not a valid JavaScript MIME type/i;

export function isChunkLoadError(error: unknown): boolean {
  const msg = error instanceof Error ? `${error.name} ${error.message}` : typeof error === "string" ? error : "";
  return PATTERN.test(msg);
}

/** Reloads the page unless it already did so in the last 20 seconds (no reload loops). Returns true when it reloads. */
export function reloadOnceForNewVersion(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const last = Number(window.sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 20_000) return false;
    window.sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
