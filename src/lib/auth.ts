import { redirect } from "@tanstack/react-router";
import { type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole } from "@/lib/db/types";
import { sessionUser } from "@/lib/auth-session";

export type SessionInfo = {
  userId: string;
  email: string;
  fullName: string | null;
  roles: AppRole[];
  suspended: boolean;
  /** Company from my_context(), used to seed the "my company" query (no extra request). */
  company?: Record<string, unknown> | null | undefined;
} | null;

/** Signed-in user, roles, suspended flag and company: one my_context() call, always from the database. */
export async function getSessionInfo(): Promise<SessionInfo> {
  const user = await sessionUser();
  if (!user) return null;
  const { data, error } = await supabase.rpc("my_context");
  if (error) throw new Error(error.message);
  const ctx = (data ?? null) as { full_name?: string | null; suspended?: boolean; removed?: boolean; roles?: AppRole[]; company?: Record<string, unknown> | null } | null;
  return {
    userId: user.id,
    email: user.email ?? "",
    fullName: ctx?.full_name ?? null,
    roles: ctx?.roles ?? [],
    suspended: !!ctx?.suspended,
    // undefined = not known here; null = no company.
    company: ctx ? (ctx.company ?? null) : undefined,
  };
}

export const sessionQueryKey = ["session-info"] as const;
export const sessionInfoQuery = (userId: string | null) => ({ queryKey: [...sessionQueryKey, userId], queryFn: getSessionInfo, staleTime: Infinity });
export function useSessionInfo() {
  return useAuth();
}
import { useAuth } from "@/components/auth/AuthProvider";

/** Same-origin path only. */
export function safeRedirect(path: unknown): string | undefined {
  return typeof path === "string" && path.startsWith("/") && !path.startsWith("//") ? path : undefined;
}

export function homeFor(roles: AppRole[]): string {
  if (roles.includes("admin")) return "/admin";
  if (roles.includes("employer")) return "/employer";
  if (roles.includes("candidate")) return "/candidate";
  return "/welcome";
}

/** For a layout route's client-only beforeLoad. */
export async function requireRole(role: AppRole, href: string, client?: QueryClient) {
  const user = await sessionUser();
  const info = user ? (client ? await client.fetchQuery(sessionInfoQuery(user.id)) : await getSessionInfo()) : null;
  if (!info) throw redirect({ to: "/login", search: { redirect: href } });
  // Aron #8: a signed-in account with no role that opens the job-seeker area (dashboard, profile) used to bounce to
  // /welcome again and again. Job seeker is the default role: set it once and let them in.
  if (!info.roles.length && role === "candidate" && user) {
    const { error } = await supabase.rpc("set_my_role", { _role: "candidate" });
    if (!error) {
      const fresh = client ? (client.removeQueries({ queryKey: sessionQueryKey }), await client.fetchQuery(sessionInfoQuery(user.id))) : await getSessionInfo();
      if (fresh?.roles.includes("candidate")) return { session: fresh };
    }
  }
  if (!info.roles.includes(role)) {
    if (role === "admin") throw redirect({ to: "/access-denied" } as never);
    throw redirect({ to: info.roles.length ? homeFor(info.roles) : "/welcome" } as never);
  }
  return { session: info };
}

export async function requireSignedIn(href: string, client?: QueryClient) {
  const user = await sessionUser();
  const info = user ? (client ? await client.fetchQuery(sessionInfoQuery(user.id)) : await getSessionInfo()) : null;
  if (!info) throw redirect({ to: "/login", search: { redirect: href } });
  return { session: info };
}

/** Friendly messages for sign-in / sign-up errors. */
export function friendlyAuthError(err: { message?: string | undefined; code?: string | undefined } | null | undefined): string {
  const m = `${err?.code ?? ""} ${err?.message ?? ""}`;
  if (/invalid_credentials|Invalid login credentials/i.test(m)) return "Wrong email or password.";
  if (/email_not_confirmed|Email not confirmed/i.test(m)) return "Please confirm your email first. Check your inbox for the link.";
  if (/user_already_exists|already registered|already been registered/i.test(m)) return "That email is already registered. Sign in instead.";
  if (/weak_password|Password should/i.test(m)) return "Use at least 8 characters with letters and numbers.";
  if (/rate limit|over_email_send_rate_limit|429/i.test(m)) return "Too many tries. Please wait a few minutes and try again.";
  if (/same_password|different from the old/i.test(m)) return "Your new password must be different from the old one.";
  if (/expired|invalid.*(token|link)|otp_expired/i.test(m)) return "This link has expired. Please ask for a new one.";
  return "Something went wrong. Please try again.";
}

export const PAUSED_MESSAGE = "Your account is paused, please contact support";

/** Remembers the job page a signed-out visitor wanted to apply to (survives the email-confirm tab). */
const RETURN_KEY = "ja:return-to";
export function rememberReturnTo(path: string) {
  try { if (safeRedirect(path)) localStorage.setItem(RETURN_KEY, path); } catch { /* storage unavailable */ }
}
export function takeReturnTo(): string | undefined {
  try { const p = localStorage.getItem(RETURN_KEY); localStorage.removeItem(RETURN_KEY); return safeRedirect(p); } catch { return undefined; }
}

/**
 * Removes everything user-specific from localStorage on sign-out or account switch,
 * so nothing from the previous user can show. Public caches (ja:public-query-cache)
 * and drafts keyed to other users stay untouched.
 */
export function clearUserLocalStorage(userId?: string) {
  try {
    const keys = Object.keys(localStorage).filter((k) =>
      k === RETURN_KEY || (k.startsWith("ja:draft:") && (!userId || k.includes(userId))));
    for (const k of keys) localStorage.removeItem(k);
  } catch { /* storage unavailable */ }
}

/** Load session info for a just-signed-in user without the query cache (sign-in cancels private queries), retrying once. Null = couldn't load. */
export async function loadSignedInInfo(qc: QueryClient, userId: string, load: () => Promise<SessionInfo> = getSessionInfo, delayMs = 300): Promise<SessionInfo> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const info = await load();
      if (info && info.userId === userId) { qc.setQueryData(sessionInfoQuery(userId).queryKey, info); return info; }
    } catch { /* retry */ }
    if (attempt === 0) await new Promise(r => setTimeout(r, delayMs));
  }
  return null;
}
