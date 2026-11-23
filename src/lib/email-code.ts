import { z } from "zod";
import type { AppRole } from "@/lib/db/types";
import { homeFor, safeRedirect } from "@/lib/auth";

export const CODE_RESEND_SECONDS = 60;
export const codeSchema = z.string().regex(/^\d{6}$/);
export const normalizeCode = (value: string) => value.replace(/\D/g, "").slice(0, 6);
export const resendSeconds = (until: number, now = Date.now()) => Math.max(0, Math.ceil((until - now) / 1000));
export const missingAccount = (error: { message?: string | undefined; code?: string | undefined }) => /signup.*(not allowed|disabled)|signups.*not allowed|user.*not found|user_not_found|signup_disabled/i.test(`${error.code ?? ""} ${error.message ?? ""}`);
export const needsReauthentication = (error: { message?: string | undefined; code?: string | undefined }) => /reauthentication/i.test(`${error.code ?? ""} ${error.message ?? ""}`);
export type SignupRole = "candidate" | "employer" | "recruiter" | "exploring";
const pendingSchema = z.object({ name: z.string().max(120), email: z.string().email(), role: z.enum(["candidate", "employer", "recruiter", "exploring"]), sent: z.boolean(), resendAt: z.number() });
/** /signup?as=seeker|employer|recruiter preselects an account choice. */
export function signupRoleFromParam(value: unknown): SignupRole | undefined {
  return value === "seeker" ? "candidate" : value === "employer" ? "employer" : value === "recruiter" ? "recruiter" : undefined;
}
export type PendingSignup = z.infer<typeof pendingSchema>;
const PENDING_KEY = "ja:pending-code-signup";
export function savePendingSignup(value: PendingSignup) { try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(value)); } catch { /* storage unavailable */ } }
export function readPendingSignup(): PendingSignup | undefined {
  try { const raw = sessionStorage.getItem(PENDING_KEY); const result = pendingSchema.safeParse(raw ? JSON.parse(raw) : null); return result.success ? result.data : undefined; } catch { return undefined; }
}
export function clearPendingSignup() { try { sessionStorage.removeItem(PENDING_KEY); } catch { /* storage unavailable */ } }
export function rememberSignupEmail(email: string) { try { sessionStorage.setItem("ja:signup-email", email); } catch { /* storage unavailable */ } }
export function takeSignupEmail() { try { const email = sessionStorage.getItem("ja:signup-email") ?? ""; sessionStorage.removeItem("ja:signup-email"); return email; } catch { return ""; } }

/** Stored choice is only a request to the existing RLS-protected RPC, never authorization. */
export async function signupDestination(roles: AppRole[], chosenRole: SignupRole, assign: (role: "candidate" | "employer") => Promise<void>): Promise<{ target: string; returning: boolean; search?: { type: "agency" } }> {
  if (roles.length) return { target: homeFor(roles), returning: true };
  // "Just exploring" is a job seeker account that skips onboarding and lands on the jobs list.
  // A recruiter is an employer account whose company is set up as a recruiting agency.
  await assign(chosenRole === "exploring" || chosenRole === "candidate" ? "candidate" : "employer");
  if (chosenRole === "recruiter") return { target: "/setup-company", search: { type: "agency" }, returning: false };
  return { target: chosenRole === "employer" ? "/setup-company" : chosenRole === "exploring" ? "/jobs" : "/candidate", returning: false };
}
export function loginDestination(roles: AppRole[], requested?: string) { return roles.length ? safeRedirect(requested) ?? homeFor(roles) : "/welcome"; }