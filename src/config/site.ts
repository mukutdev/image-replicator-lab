export const SITE_URL = (import.meta.env["VITE_SITE_URL"] || "https://staging.jobsanytime.net").replace(/\/$/, "");

/** Self-referencing public URL without search, hash or a trailing path slash. */
export function canonicalUrl(path: string): string {
  const clean = path.split(/[?#]/)[0]?.replace(/\/+$/, "") || "";
  return `${SITE_URL}${clean.startsWith("/") || !clean ? clean : `/${clean}`}`;
}
/** The real public site (Aron C33): links people share (referral links) always use it, never the staging or preview address. */
export const PUBLIC_SITE_URL = "https://jobsanytime.net";
