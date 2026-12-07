/**
 * Visitor analytics (Aron Dec 7).
 * - JobsAnytime's own counter (Admin → Analytics) runs on the hosts below; no cookies, no personal data.
 * - Google Analytics 4 and Lucky Orange load only when their ID is filled in here.
 *   GA4: Admin → Data streams → Web → "Measurement ID" (looks like G-XXXXXXXXXX).
 *   Lucky Orange: Settings → Tracking code → the Site ID in the script URL.
 */
export const GA_MEASUREMENT_ID = "G-CDYCSKV24D"; // Aron, Dec 7
export const LUCKY_ORANGE_SITE_ID = "";

/** Only real site addresses are counted (not the editor preview or a developer's computer). */
export const ANALYTICS_HOSTS = ["jobsanytime.net", "www.jobsanytime.net", "staging.jobsanytime.net", "jobsanytime.mukutdev.site"] as const;
