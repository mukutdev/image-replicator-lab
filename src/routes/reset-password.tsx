import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { AuthField, AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { supabase } from "@/integrations/supabase/client";
import { friendlyAuthError, getSessionInfo, homeFor } from "@/lib/auth";
import { PASSWORD_RULE, passwordError } from "@/lib/password";
import { useQueryClient } from "@tanstack/react-query";
import { sessionQueryKey } from "@/lib/auth";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => pageHead("Choose a new password", "Set a new password for your JobsAnytime account."),
  component: ResetPage,
});

function ResetPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [ready, setReady] = useState<boolean | null>(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState<{ pw?: string; pw2?: string }>({});
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
      else setTimeout(() => setReady((r) => r ?? false), 1500);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n: typeof err = {};
    const pwErr = passwordError(pw);
    if (pwErr) n.pw = pwErr;
    if (pw2 !== pw) n.pw2 = "Passwords don't match";
    setErr(n);
    if (Object.keys(n).length) return;
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setFormErr(friendlyAuthError(error));
    setDone(true);
  };

  return (
    <AuthLayout>
      {done ? (
        <div className="text-center">
          <CheckCircle2 className="mx-auto size-12 text-primary" />
          <h1 className="mt-5 text-2xl font-bold text-ink">Password updated</h1>
          <p className="mt-2 text-muted-foreground">You're signed in with your new password.</p>
          <Button size="lg" className="mt-8 h-11 w-full" onClick={async () => {
            const info = await qc.fetchQuery({ queryKey: sessionQueryKey, queryFn: getSessionInfo, staleTime: 0 });
            await navigate({ to: homeFor(info?.roles ?? []) } as never);
          }}>Continue</Button>
        </div>
      ) : ready === false ? (
        <div className="text-center">
          <h1 className="text-2xl font-bold text-ink">This link has expired</h1>
          <p className="mt-2 text-muted-foreground">Reset links work once and expire after an hour. Ask for a new one.</p>
          <Button asChild size="lg" className="mt-8 h-11 w-full"><Link to="/forgot-password">Send a new link</Link></Button>
        </div>
      ) : (
        <>
          <h1 className="text-2xl font-bold text-ink">Choose a new password</h1>
          <p className="mt-1 text-muted-foreground">Use at least 8 characters.</p>
          <form onSubmit={submit} noValidate className="mt-8 space-y-4">
            {formErr ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{formErr}</p> : null}
            <AuthField id="password" label="New password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={pw} onChange={setPw} error={err.pw} hint={PASSWORD_RULE} />
            <AuthField id="password2" label="Confirm new password" type="password" autoComplete="new-password" placeholder="Type it again" value={pw2} onChange={setPw2} error={err.pw2} />
            <Button type="submit" size="lg" className="h-11 w-full" disabled={!ready} loading={busy} loadingText="Saving…">Save new password</Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
