/** Pure rules for the "Choose how to post" step. */
export const FREE_INCLUDES = ["Website listing only — no WhatsApp or email distribution.", "30 days on the website"] as const;
export const FREE_CARD_SUBTITLE = "Website listing only — no WhatsApp or email distribution · Free";
export const TRIAL_TITLE = "Free trial post — included in your 14-day trial (website only)";
export const TRIAL_NO_PAY_NOTE = "Add the pay to post with your trial.";
/** Trial option only for a started, still-active trial. */
export const showTrialOption = (t: { started?: boolean; active?: boolean } | null | undefined) => t?.started === true && t?.active === true;
/** Savings of the pack versus buying the same number of Standard posts (0 when none). */
export const packSavingsCents = (standardCents: number, pack: { price_cents: number; quantity: number } | null | undefined) =>
  pack ? Math.max(0, standardCents * pack.quantity - pack.price_cents) : 0;
/** Free and trial posts never hide salary. */
export const hideSalaryAllowed = (method: string | null) => !!method && method !== "free" && method !== "trial";
/** Free and trial skip the order summary and checkout. */
export const isFreePath = (method: string | null) => method === "free" || method === "trial";
