import { useEffect, useState } from "react";
import { track } from "@/lib/site-analytics";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { Briefcase, Building2, Check, Users } from "lucide-react";
import { toast } from "sonner";
import { AuthField, AuthLayout, emailOk } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { supabase } from "@/integrations/supabase/client";
import { loadSignedInInfo, safeRedirect, sessionQueryKey, takeReturnTo } from "@/lib/auth";
import { setMyRole, updateMyProfile } from "@/lib/db/profiles";
import { acceptTeamInvites } from "@/lib/team";
import { EmailCodeStep } from "@/components/auth/EmailCodeStep";
import { GUEST_RETURN_PATH, GUEST_SAVED_NOTE, guestContinueTarget, hasGuestDraft } from "@/lib/guest-post";
import { CODE_RESEND_SECONDS, clearPendingSignup, readPendingSignup, savePendingSignup, signupDestination, signupRoleFromParam, takeSignupEmail, type SignupRole } from "@/lib/email-code";

import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
export const Route = createFileRoute("/signup")({
  validateSearch: (search: Record<string, unknown>): { as?: "seeker" | "employer" | "recruiter"; job?: "saved"; redirect?: string } => {
    const as = search["as"];
    const redirect = safeRedirect(search["redirect"]);
    return { ...(redirect ? { redirect } : {}), ...(as === "seeker" || as === "employer" || as === "recruiter" ? { as } : {}), ...(search["job"] === "saved" ? { job: "saved" as const } : {}) };
  },
  head: () => pageHead("Create your account", "Join JobsAnytime to find work or hire across Jewish communities nationwide."),
  component: SignupPage,
});

/** Selected = brand border + tint + check; unselected = full-strength text on a plain card. */
function roleCardClass(selected: boolean, extra: string) {
  return cn(extra, "border-2 text-ink hover:text-ink", selected ? "border-primary bg-primary/10 hover:bg-primary/15" : "border-input bg-surface hover:border-primary/60 hover:bg-surface");
}

function SignupPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { as, job, redirect: returnPath } = Route.useSearch();
  const [f, setF] = useState({ name: "", email: "" });
  const [err, setErr] = useState<Partial<Record<keyof typeof f, string>>>({});
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [role, setRole] = useState<SignupRole>(() => signupRoleFromParam(as) ?? "candidate");
  const lockedRole = !!signupRoleFromParam(as);
  const [changeRole, setChangeRole] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  useEffect(() => {
    const pending = readPendingSignup();
    // A link such as ?as=recruiter wins over an older unsent choice.
    const requested = signupRoleFromParam(as);
    // Only a sign-up whose code was already sent is resumed; unsent typing never carries over (e.g. from /login).
    if (pending?.sent) { setF({ name: pending.name, email: pending.email }); setRole(pending.role); setSent(true); setResendAt(pending.resendAt); }
    else if (pending) clearPendingSignup();
    if (requested && !pending?.sent) setRole(requested);
    const prefill = takeSignupEmail();
    if (prefill) { setF(previous => ({ ...previous, email: prefill })); setSent(false); }
  }, []);
  const persist = (nextSent: boolean, until: number) => savePendingSignup({ ...f, email: f.email.trim(), name: f.name.trim(), role, sent: nextSent, resendAt: until });
  const sendCode = async () => {
    const { error } = await supabase.auth.signInWithOtp({ email: f.email.trim(), options: { shouldCreateUser: true, data: { full_name: f.name.trim() } } });
    if (error) throw error;
  };
  const finish = async (user: User) => {
    const info = await loadSignedInInfo(qc, user.id);
    if (!info) { await navigate({ to: "/" } as never); return; }
    const result = await signupDestination(info.roles, role, async chosen => {
      await updateMyProfile({ full_name: f.name.trim() });
      await setMyRole(chosen);
      await qc.invalidateQueries({ queryKey: sessionQueryKey });
    });
    clearPendingSignup();
    if (result.returning) toast.success("Welcome back — you already have an account.");
    // signup_completed is sent by the database for every new account (form, Google, apply), so only logins are tracked here.
    if (result.returning) track("login_completed", { role, source: "signup", method: "email_code" });
    if (!result.returning && role === "exploring") toast.message("You can finish your profile any time.");
    // Dec 26 (Aron #1): a team invite for this email joins the inviting company right away, new or returning account,
    // whichever role was picked, so the person lands in that company's employer area.
    const team = await acceptTeamInvites(qc);
    if (team.joined > 0) { toast.success("You've joined your team on JobsAnytime."); await navigate({ to: "/employer" } as never); return; }
    if (team.message) toast.message(team.message);
    // A job typed on /post-a-job continues on the employer form (company setup first for new employers).
    const employer = result.returning ? info.roles.includes("employer") : role === "employer" || role === "recruiter";
    if (returnPath && employer) {
      if (!info.company) { await navigate({ to: "/setup-company", search: { ...(role === "recruiter" ? { type: "agency" as const } : {}), redirect: returnPath } }); return; }
      await navigate({ href: returnPath }); return;
    }
    const guestNext = guestContinueTarget({ guestDraft: hasGuestDraft(), employer, needsCompany: !result.returning });
    if (guestNext === GUEST_RETURN_PATH) { await navigate({ to: "/employer/jobs/new", search: { from: "guest" } }); return; }
    // Job seekers go back to the page they came from (job apply, resume hub card), new or returning.
    const seeker = result.returning ? info.roles.includes("candidate") : role === "candidate";
    const back = seeker ? takeReturnTo() : undefined;
    if (!back && result.search) { await navigate({ to: "/setup-company", search: result.search }); return; }
    // href keeps any ?query in a return link (e.g. /candidate/resume?start=upload).
    await navigate({ href: back ?? result.target });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n: typeof err = {};
    if (!f.name.trim()) n.name = "Enter your full name";
    else if (f.name.trim().length > 120) n.name = "Use a name under 120 characters";
    if (!f.email.trim()) n.email = "Enter your email";
    else if (!emailOk(f.email)) n.email = "That doesn't look like a valid email";
    setErr(n);
    setFormErr(null);
    if (Object.keys(n).length) return;
    setBusy(true);
    try {
      persist(false, 0);
      await sendCode();
      const until = Date.now() + CODE_RESEND_SECONDS * 1000;
      setResendAt(until); persist(true, until); setSent(true);
    } catch {
      setFormErr("Couldn't send the code. Please try again in a minute.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout step={sent ? 2 : 1} active={role === "employer" || role === "recruiter" ? "employer" : "seeker"}>
      {sent ? (
        <EmailCodeStep email={f.email.trim()} resendAt={resendAt} onResend={sendCode} onResent={until => { setResendAt(until); persist(true, until); }} onDifferentEmail={() => { setSent(false); persist(false, resendAt); }} onVerified={finish} />
      ) : (
        <>
          {job === "saved" ? <p role="status" className="mb-4 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm font-medium text-ink">{GUEST_SAVED_NOTE} New here? Create your account below; already have one? Enter the same email and we'll sign you in.</p> : null}
          <h1 className="text-2xl font-bold text-ink">Welcome to JobsAnytime</h1>
          <p className="mt-1 text-muted-foreground">Create your account in seconds.</p>
          <GoogleSignInButton label="Sign up with Google" />
          <form onSubmit={submit} noValidate className="mt-8 space-y-4">
            {formErr ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{formErr}</p> : null}
            <AuthField id="name" label="Full name" type="text" autoComplete="name" placeholder="Your full name"
              value={f.name} onChange={(v) => setF({ ...f, name: v })} error={err.name} />
            <AuthField id="email" label="Email" type="email" autoComplete="email" placeholder="Your email address"
              value={f.email} onChange={(v) => setF({ ...f, email: v })} error={err.email} />
            {/* C41: the link already says who they are (e.g. ?as=seeker from Upload Resume) → show it as a line with "Change", not a third question. */}
            {lockedRole && !changeRole ? (
              <p className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-border bg-muted px-3 text-sm text-ink">
                <span>Signing up as <strong>{role === "candidate" ? "a job seeker" : role === "recruiter" ? "a recruiter" : "an employer"}</strong></span>
                <Button type="button" variant="link" className="h-auto min-h-11 px-0" onClick={() => setChangeRole(true)}>Change</Button>
              </p>
            ) : (
              <div role="radiogroup" aria-label="Account type" className="grid grid-cols-3 gap-2 sm:gap-3">
              {([{ id: "candidate", label: "Job seeker", Icon: Briefcase }, { id: "employer", label: "Employer", Icon: Building2 }, { id: "recruiter", label: "Recruiter", Icon: Users }] as const).map(option => <Button key={option.id} role="radio" aria-checked={role === option.id} variant="outline" className={roleCardClass(role === option.id, "relative h-16 min-w-0 flex-col gap-1 px-1 text-xs sm:h-14 sm:flex-row sm:gap-2 sm:px-2 sm:text-sm")} type="button" onClick={() => { if (option.id === "recruiter" && !returnPath) void navigate({ to: "/recruiters" }); else setRole(option.id); }}><option.Icon className="size-4 shrink-0" aria-hidden /><span className="truncate">{option.label}</span>{role === option.id ? <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-3" aria-hidden /></span> : null}</Button>)}
            </div>
            )}
            {role === "recruiter" ? <p className="text-xs text-muted-foreground">An employer account set up as a recruiting agency, so you can post jobs for your clients.</p> : null}
            <Button type="submit" size="lg" className="h-11 w-full" loading={busy} loadingText="Creating your account…">
              Create account
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              By continuing, you agree to JobsAnytime&apos;s{" "}
              <Link to="/terms" target="_blank" className="font-medium text-primary underline-offset-2 hover:underline">Terms</Link>{" "}and{" "}
              <Link to="/privacy" target="_blank" className="font-medium text-primary underline-offset-2 hover:underline">Privacy Policy</Link>.
            </p>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" search={returnPath ? { redirect: returnPath } : job === "saved" ? { redirect: GUEST_RETURN_PATH } : {}} className="font-medium text-primary hover:text-primary-hover">Sign in</Link>
          </p>
        </>
      )}
    </AuthLayout>
  );
}
