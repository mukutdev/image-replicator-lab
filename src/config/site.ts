export const SITE_URL = (import.meta.env["VITE_SITE_URL"] || "https://jobsanytime.mukutdev.site").replace(/\/$/, "");

/** Self-referencing public URL without search, hash or a trailing path slash. */
export function canonicalUrl(path: string): string {
  const clean = path.split(/[?#]/)[0]?.replace(/\/+$/, "") || "";
  return `${SITE_URL}${clean.startsWith("/") || !clean ? clean : `/${clean}`}`;
}