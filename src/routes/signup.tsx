import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { EnvelopeIcon } from "@/components/motion/Motion";
import { AuthField, AuthLayout, emailOk } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { supabase } from "@/integrations/supabase/client";
import { friendlyAuthError } from "@/lib/auth";
import { PASSWORD_RULE, passwordError } from "@/lib/password";

export const Route = createFileRoute("/signup")({
  head: () => pageHead("Create your account", "Join JobsAnytime to find work or hire across Jewish communities nationwide."),
  component: SignupPage,
});

function SignupPage() {
  const [f, setF] = useState({ name: "", email: "", pw: "" });
  const [err, setErr] = useState<Partial<Record<keyof typeof f, string>>>({});
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n: typeof err = {};
    if (!f.name.trim()) n.name = "Enter your full name";
    if (!f.email.trim()) n.email = "Enter your email";
    else if (!emailOk(f.email)) n.email = "That doesn't look like a valid email";
    const pwErr = passwordError(f.pw);
    if (pwErr) n.pw = pwErr;
    setErr(n);
    setFormErr(null);
    if (Object.keys(n).length) return;
    setBusy(true);
    const name = f.name.trim();
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.pw,
      options: { emailRedirectTo: `${window.location.origin}/welcome`, data: { full_name: name } },
    });
    setBusy(false);
    if (error) return setFormErr(friendlyAuthError(error));
    if (data.user && data.user.identities?.length === 0) {
      return setFormErr("That email is already registered. Sign in instead.");
    }
    // Saved to profiles.full_name on the welcome step after email confirmation.
    localStorage.setItem("ja:pending-name", name);
    setSent(true);
  };

  return (
    <AuthLayout step={sent ? 2 : 1}>
      {sent ? (
        <div className="animate-step-in text-center">
          <EnvelopeIcon />
          <h1 className="mt-5 text-2xl font-bold text-ink">Check your email</h1>
          <p className="mt-2 text-muted-foreground">
            We sent a confirmation link to <span className="font-medium text-ink">{f.email.trim()}</span>. Click it to finish creating your account.
          </p>
          <Button asChild size="lg" variant="outline" className="mt-8 h-11 w-full"><Link to="/login">Back to sign in</Link></Button>
        </div>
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
            <AuthField id="password" label="Password" type="password" autoComplete="new-password" placeholder="At least 8 characters"
              value={f.pw} onChange={(v) => setF({ ...f, pw: v })} error={err.pw} hint={PASSWORD_RULE} />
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
