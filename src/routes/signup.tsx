import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { Briefcase, Building2, Check, Search } from "lucide-react";
import { toast } from "sonner";
import { AuthField, AuthLayout, emailOk } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { supabase } from "@/integrations/supabase/client";
import { sessionInfoQuery, sessionQueryKey, takeReturnTo } from "@/lib/auth";
import { setMyRole, updateMyProfile } from "@/lib/db/profiles";
import { EmailCodeStep } from "@/components/auth/EmailCodeStep";
import { CODE_RESEND_SECONDS, clearPendingSignup, readPendingSignup, savePendingSignup, signupDestination, takeSignupEmail, type SignupRole } from "@/lib/email-code";

export const Route = createFileRoute("/signup")({
  head: () => pageHead("Create your account", "Join JobsAnytime to find work or hire across Jewish communities nationwide."),
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: "", email: "" });
  const [err, setErr] = useState<Partial<Record<keyof typeof f, string>>>({});
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [role, setRole] = useState<SignupRole>("candidate");
  const [resendAt, setResendAt] = useState(0);
  useEffect(() => {
    const pending = readPendingSignup();
    if (pending) { setF({ name: pending.name, email: pending.email }); setRole(pending.role); setSent(pending.sent); setResendAt(pending.resendAt); }
    const prefill = takeSignupEmail();
    if (prefill) { setF(previous => ({ ...previous, email: prefill })); setSent(false); }
  }, []);
  const persist = (nextSent: boolean, until: number) => savePendingSignup({ ...f, email: f.email.trim(), name: f.name.trim(), role, sent: nextSent, resendAt: until });
  const sendCode = async () => {
    const { error } = await supabase.auth.signInWithOtp({ email: f.email.trim(), options: { shouldCreateUser: true, data: { full_name: f.name.trim() } } });
    if (error) throw error;
  };
  const finish = async (user: User) => {
    const info = await qc.fetchQuery(sessionInfoQuery(user.id));
    if (!info || info.userId !== user.id) throw new Error("Account details unavailable");
    const result = await signupDestination(info.roles, role, async chosen => {
      await updateMyProfile({ full_name: f.name.trim() });
      await setMyRole(chosen);
      await qc.invalidateQueries({ queryKey: sessionQueryKey });
    });
    clearPendingSignup();
    if (result.returning) toast.success("Welcome back — you already have an account.");
    if (!result.returning && role === "exploring") toast.message("You can finish your profile any time.");
    const back = !result.returning && role === "candidate" ? takeReturnTo() : undefined;
    await navigate({ to: back ?? result.target } as never);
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
    <AuthLayout step={sent ? 2 : 1} active={role === "employer" ? "employer" : "seeker"}>
      {sent ? (
        <EmailCodeStep email={f.email.trim()} resendAt={resendAt} onResend={sendCode} onResent={until => { setResendAt(until); persist(true, until); }} onDifferentEmail={() => { setSent(false); persist(false, resendAt); }} onVerified={finish} />
      ) : (
        <>
          <h1 className="text-2xl font-bold text-ink">Welcome to JobsAnytime</h1>
          <p className="mt-1 text-muted-foreground">Create your account in seconds.</p>
          <form onSubmit={submit} noValidate className="mt-8 space-y-4">
            {formErr ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{formErr}</p> : null}
            <AuthField id="name" label="Full name" type="text" autoComplete="name" placeholder="Your full name"
              value={f.name} onChange={(v) => setF({ ...f, name: v })} error={err.name} />
            <AuthField id="email" label="Email" type="email" autoComplete="email" placeholder="Your email address"
              value={f.email} onChange={(v) => setF({ ...f, email: v })} error={err.email} />
            <div role="radiogroup" aria-label="Account type" className="grid grid-cols-2 gap-3">
              {([{ id: "candidate", label: "Job seeker", Icon: Briefcase }, { id: "employer", label: "Employer", Icon: Building2 }] as const).map(option => <Button key={option.id} role="radio" aria-checked={role === option.id} variant={role === option.id ? "secondary" : "outline"} className="h-14 gap-2" type="button" onClick={() => { setRole(option.id); savePendingSignup({ ...f, role: option.id, sent: false, resendAt }); }}><option.Icon className="size-4" />{option.label}{role === option.id ? <Check className="size-4" /> : null}</Button>)}
              <Button role="radio" aria-checked={role === "exploring"} variant={role === "exploring" ? "secondary" : "outline"} className="col-span-2 h-14 gap-2" type="button" onClick={() => { setRole("exploring"); savePendingSignup({ ...f, role: "exploring", sent: false, resendAt }); }}><Search className="size-4" />Just exploring – browse jobs for now{role === "exploring" ? <Check className="size-4" /> : null}</Button>
            </div>
            {role === "exploring" ? <p className="text-xs text-muted-foreground">You can finish your profile any time.</p> : null}
            <Button type="submit" size="lg" className="h-11 w-full" loading={busy} loadingText="Creating your account…">
              Create account
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              By continuing you agree to our Terms and Privacy Policy.
            </p>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-primary hover:text-primary-hover">Sign in</Link>
          </p>
        </>
      )}
    </AuthLayout>
  );
}
