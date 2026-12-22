import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyAuthError } from "@/lib/auth";
import {
  CODE_RESEND_SECONDS,
  codeSchema,
  needsReauthentication,
  resendSeconds,
} from "@/lib/email-code";
import { PASSWORD_RULE, passwordError } from "@/lib/password";
import { AuthField } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { CodeInput } from "./CodeInput";

export function OptionalPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [current, setCurrent] = useState("");
  const [code, setCode] = useState("");
  const [reauth, setReauth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<{
    password?: string | undefined;
    confirm?: string | undefined;
    current?: string | undefined;
  }>({});
  const [resendAt, setResendAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const sendReauth = async () => {
    if (resendSeconds(resendAt)) {
      setError("Please wait a minute before requesting another code.");
      return;
    }
    const { error: sendError } = await supabase.auth.reauthenticate();
    if (sendError) {
      setError("Couldn't send the code. Please try again in a minute.");
      return;
    }
    setResendAt(Date.now() + CODE_RESEND_SECONDS * 1000);
    setReauth(true);
    setCode("");
    setError(null);
    window.setTimeout(() => input.current?.focus(), 0);
  };
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const next = {
      password: passwordError(password),
      confirm: password !== confirm ? "Passwords don't match" : undefined,
    };
    setFields(next);
    setError(null);
    if (next.password || next.confirm) return;
    if (reauth && !codeSchema.safeParse(code).success) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    setBusy(true);
    try {
      const { error: saveError } = await supabase.auth.updateUser({
        password,
        ...(current ? { current_password: current } : {}),
        ...(reauth ? { nonce: code } : {}),
      });
      if (saveError) {
        if (needsReauthentication(saveError)) {
          await sendReauth();
          return;
        }
        if (/current.password/i.test(saveError.message)) {
          setFields({
            current:
              "Enter your current password, or reset it using Forgot password on the sign-in page.",
          });
          return;
        }
        if (
          reauth &&
          /nonce|otp|expired|invalid.*code/i.test(`${saveError.code} ${saveError.message}`)
        ) {
          setCode("");
          setError("That code is wrong or has expired. Try again or get a new code.");
          window.setTimeout(() => input.current?.focus(), 0);
          return;
        }
        setError(friendlyAuthError(saveError));
        return;
      }
      setPassword("");
      setConfirm("");
      setCurrent("");
      setCode("");
      setReauth(false);
      setResendAt(0);
      toast.success("Password saved. Next time you can sign in with it.");
      // Marks the account so the "add a password" bar stops showing (see lib/password-nudge.ts).
      void supabase.auth.updateUser({ data: { password_set: true } });
      window.dispatchEvent(new Event("ja:password-set"));
    } catch {
      setError("Couldn't save your password. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="password" className="max-w-xl scroll-mt-24 space-y-5 border-t border-border pt-6">
      <div>
        <h2 className="text-lg font-semibold text-ink">Password (optional)</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          You can always sign in with a code sent to your email. Add a password if you also want to
          sign in with one.
        </p>
      </div>
      <form onSubmit={save} noValidate className="space-y-4">
        <AuthField
          id="current-password"
          label="Current password (if you have one)"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={setCurrent}
          error={fields.current}
        />
        <AuthField
          id="new-password"
          label="New password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            setReauth(false);
            setCode("");
          }}
          error={fields.password}
          hint={PASSWORD_RULE}
        />
        <AuthField
          id="confirm-password"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={setConfirm}
          error={fields.confirm}
        />
        {reauth ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              We emailed you a code to confirm it's you
            </p>
            <CodeInput ref={input} value={code} onChange={setCode} disabled={busy} />
            <Button
              variant="link"
              type="button"
              className="min-h-11 px-0"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await sendReauth();
                } catch {
                  setError("Couldn't send the code. Please try again in a minute.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Send a new code
            </Button>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button
          type="submit"
          className="h-11 w-full sm:w-auto"
          loading={busy}
          loadingText="Saving…"
        >
          Save password
        </Button>
      </form>
    </section>
  );
}
