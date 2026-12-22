/**
 * Dec 22 (Aron): after the first email-code sign-in, offer a faster way back — add a password (or use Google).
 * Email-code sign-ups also get a random hidden password from the auth service, so we can't read "has a password"
 * from the database; the app marks user_metadata.password_set when the user saves one or signs in with one.
 */
export const PASSWORD_NUDGE_KEY = "ja:password-nudge:until";
export const PASSWORD_NUDGE_SNOOZE_DAYS = 30;
export const LOGIN_PREF_KEY = "ja:login-pref";

type Meta = { password_set?: unknown } | null | undefined;
type AppMeta = { provider?: unknown; providers?: unknown } | null | undefined;

/** Show the nudge only to email-code users who have not set a password and have not snoozed it. */
export function shouldNudgePassword(
  userMeta: Meta,
  appMeta: AppMeta,
  snoozedUntil: string | null,
  now: number,
): boolean {
  if (userMeta?.password_set === true) return false;
  const providers = Array.isArray(appMeta?.providers) ? appMeta.providers : [appMeta?.provider];
  if (providers.includes("google")) return false;
  const until = Number(snoozedUntil ?? 0);
  return !(Number.isFinite(until) && until > now);
}

export function snoozeUntil(now: number): string {
  return String(now + PASSWORD_NUDGE_SNOOZE_DAYS * 24 * 60 * 60 * 1000);
}

export type LoginPref = { method: "code" | "password"; email: string };

/** Last sign-in method + email on this device, so "next time they enter the email it asks for the password". */
export function readLoginPref(raw: string | null): LoginPref | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<LoginPref>;
    if (
      (v.method === "code" || v.method === "password") &&
      typeof v.email === "string" &&
      v.email.length <= 320
    )
      return { method: v.method, email: v.email };
  } catch {
    /* ignore bad data */
  }
  return null;
}
