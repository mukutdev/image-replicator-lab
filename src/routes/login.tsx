import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { AuthField, AuthLayout, emailOk } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { supabase } from "@/integrations/supabase/client";
import { friendlyAuthError, getSessionInfo, homeFor, safeRedirect, sessionQueryKey } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ redirect: z.string().optional() }),
  head: () => pageHead("Sign in", "Sign in to your JobsAnytime candidate or employer account."),
  component: LoginPage,
});

function LoginPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<{ email?: string; pw?: string }>({});
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof err = {};
    if (!email.trim()) next.email = "Enter your email";
    else if (!emailOk(email)) next.email = "That doesn't look like a valid email";
    if (!pw) next.pw = "Enter your password";
    setErr(next);
    setFormErr(null);
    if (next.email || next.pw) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    if (error) {
      setBusy(false);
      return setFormErr(friendlyAuthError(error));
    }
    await qc.invalidateQueries({ queryKey: sessionQueryKey });
    const info = await getSessionInfo();
    const roles = info?.roles ?? [];
    const target = roles.length ? safeRedirect(search.redirect) ?? homeFor(roles) : "/welcome";
    await navigate({ to: target } as never);
  };

  return (
    <AuthLayout>
      <h1 className="text-2xl font-bold text-ink">Welcome back</h1>
      <p className="mt-1 text-muted-foreground">Sign in to manage your jobs and applications.</p>
      <form onSubmit={submit} noValidate className="mt-8 space-y-4">
        {formErr ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{formErr}</p> : null}
        <AuthField id="email" label="Email" type="email" autoComplete="email" placeholder="Your email address" value={email} onChange={setEmail} error={err.email} />
        <AuthField id="password" label="Password" type="password" autoComplete="current-password" placeholder="Your password" value={pw} onChange={setPw} error={err.pw}
          extra={<Link to="/forgot-password" className="text-xs font-medium text-primary hover:text-primary-hover">Forgot password?</Link>} />
        <Button type="submit" size="lg" className="h-11 w-full" loading={busy} loadingText="Signing in…">Sign in</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to JobsAnytime? <Link to="/signup" className="font-medium text-primary hover:text-primary-hover">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
