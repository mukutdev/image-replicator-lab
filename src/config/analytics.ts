/**
 * Visitor analytics (Aron Dec 7).
 * - JobsAnytime's own counter (Admin → Analytics) runs on the hosts below; no cookies, no personal data.
 * - Google Analytics 4, Lucky Orange and PostHog load only when their ID is filled in here.
 *   GA4: Admin → Data streams → Web → "Measurement ID" (looks like G-XXXXXXXXXX).
 *   Lucky Orange: Settings → Tracking code → the Site ID in the script URL.
 */
export const GA_MEASUREMENT_ID = "G-CDYCSKV24D"; // Aron, Dec 7
export const LUCKY_ORANGE_SITE_ID = "";
/**
 * PostHog (Aron, Dec 7): Project settings → "Project API key" (starts with phc_) and the region host
 * (US: https://us.i.posthog.com, EU: https://eu.i.posthog.com). This key is meant to be public.
 */
export const POSTHOG_KEY = "phc_mrDiZX57BS2Nm56hk8d7z3UsL6RFtE9qUrpXwQ7ZJo4p"; // Aron's PostHog project 795940 (US Cloud), Dec 7
export const POSTHOG_HOST = "https://us.i.posthog.com";

/** Only real site addresses are counted (not the editor preview or a developer's computer). */
export const ANALYTICS_HOSTS = ["jobsanytime.net", "www.jobsanytime.net"] as const; // live site only since launch (Dec 13); staging tests stay out of the numbers
