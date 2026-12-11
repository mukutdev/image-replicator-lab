/**
 * Old WordPress addresses on jobsanytime.net (from its page sitemap, Dec 11) → the matching new page,
 * so old links, bookmarks and Google results keep working after the domain moves. Job pages
 * (/jobs/<slug>/) already use the same address and need no entry.
 */
const MAP: Record<string, string> = {
  "/membership-levels": "/employers",
  "/submit-your-job": "/post-a-job",
  "/job-submitted": "/employer/jobs",
  "/all": "/jobs",
  "/register": "/signup",
  "/account": "/login",
  "/password-reset": "/login",
  "/membership-checkout": "/employers",
  "/membership-checkout/membership-confirmation": "/employer/billing",
  "/membership-account": "/employer/billing",
  "/membership-account/membership-orders": "/employer/billing",
  "/membership-account/membership-billing": "/employer/billing",
  "/membership-account/membership-cancel": "/employer/billing",
  "/membership-account/your-profile": "/login",
};

/** New address for an old WordPress path, or null. Trailing slashes and case are ignored. */
export function legacyRedirect(pathname: string): string | null {
  const p = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  return MAP[p] ?? null;
}
