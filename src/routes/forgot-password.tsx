import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, MailCheck } from "lucide-react";
import { AuthField, AuthLayout, emailOk } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { supabase } from "@/integrations/supabase/client";
import { friendlyAuthError } from "@/lib/auth";

export const Route = createFileRoute("/forgot-password")({
  head: () => pageHead("Reset your password", "Get a link to reset your JobsAnytime password."),
  component: ForgotPage,
});

function ForgotPage() {
  const [email, setEmail] = useState("");
  const [err, setErr] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <AuthLayout>
      {sent ? (
        <div className="text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10"><MailCheck className="size-7 text-primary" /></div>
          <h1 className="mt-5 text-2xl font-bold text-ink">Check your email</h1>
          <p className="mt-2 text-muted-foreground">We sent a reset link to <span className="font-medium text-ink">{email.trim()}</span>. It expires in 1 hour.</p>
          <Button asChild size="lg" className="mt-8 h-11 w-full"><Link to="/login">Back to sign in</Link></Button>
          <p className="mt-4 text-sm text-muted-foreground">
            Didn't get it? Check spam or <button type="button" onClick={() => setSent(false)} className="font-medium text-primary hover:text-primary-hover">try another email</button>
          </p>
        </div>
      ) : (
        <>
          <Link to="/login" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" />Back to sign in</Link>
          <h1 className="mt-6 text-2xl font-bold text-ink">Forgot your password?</h1>
          <p className="mt-1 text-muted-foreground">Enter your email and we'll send you a reset link.</p>
          <form noValidate className="mt-8 space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            const m = !email.trim() ? "Enter your email" : !emailOk(email) ? "That doesn't look like a valid email" : undefined;
            setErr(m);
            if (m) return;
            setBusy(true);
            const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
            setBusy(false);
            if (error) setErr(friendlyAuthError(error));
            else setSent(true);
          }}>
            <AuthField id="email" label="Email" type="email" autoComplete="email" placeholder="Your email address" value={email} onChange={setEmail} error={err} />
            <Button type="submit" size="lg" className="h-11 w-full" loading={busy} loadingText="Sending…">Send reset link</Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
