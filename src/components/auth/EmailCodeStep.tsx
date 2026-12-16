import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { authSession } from "@/lib/auth-session";
import { CODE_RESEND_SECONDS, codeSchema, resendSeconds } from "@/lib/email-code";
import { Button } from "@/components/ui/button";
import { CodeInput } from "./CodeInput";
import { EnvelopeIcon } from "@/components/motion/Motion";

export function EmailCodeStep({ email, resendAt, onResend, onResent, onDifferentEmail, onVerified }: {
  email: string; resendAt: number; onResend: () => Promise<void>; onResent: (until: number) => void; onDifferentEmail: () => void; onVerified: (user: User) => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(CODE_RESEND_SECONDS);
  const input = useRef<HTMLInputElement>(null);
  const locked = useRef(false);
  const verifiedUser = useRef<User | null>(null);
  useEffect(() => { if (!busy && error) input.current?.focus(); }, [busy, error]);
  useEffect(() => {
    const tick = () => setSeconds(resendSeconds(resendAt));
    tick(); const timer = window.setInterval(tick, 1000); return () => window.clearInterval(timer);
  }, [resendAt]);
  async function verify(token: string) {
    if (locked.current || !codeSchema.safeParse(token).success) return;
    locked.current = true; setBusy(true); setError(null);
    let verified = false;
    try {
      if (verifiedUser.current) { verified = true; await onVerified(verifiedUser.current); return; }
      const { data, error: verificationError } = await supabase.auth.verifyOtp({ email, token, type: "email" });
      if (verificationError || !data.user || !data.session) throw new Error("code");
      verified = true;
      verifiedUser.current = data.user;
      authSession.set(data.session);
      await onVerified(data.user);
    } catch {
      setError(verified ? "You're signed in, but we couldn't open your account. Please try again." : "That code is wrong or has expired. Try again or get a new code.");
      if (!verified) setCode("");
    } finally {
      locked.current = false; setBusy(false); window.setTimeout(() => input.current?.focus(), 0);
    }
  }
  async function resend() {
    if (locked.current || resendSeconds(resendAt)) return;
    locked.current = true; setBusy(true); setError(null);
    try { await onResend(); onResent(Date.now() + CODE_RESEND_SECONDS * 1000); setCode(""); }
    catch { setError("Couldn't send the code. Please try again in a minute."); }
    finally { locked.current = false; setBusy(false); input.current?.focus(); }
  }
  return <div className="space-y-5">
    <div className="text-center"><EnvelopeIcon /><h1 className="mt-5 text-2xl font-bold text-ink">Check your email</h1><p className="mt-2 text-muted-foreground">Enter the code sent to <span className="break-words font-medium text-ink">{email}</span>.</p>
      <Button variant="link" className="min-h-11" disabled={busy} onClick={onDifferentEmail}>Use a different email</Button>
    </div>
    <form onSubmit={e => { e.preventDefault(); void verify(code); }} className="space-y-4">
      <CodeInput ref={input} value={code} error={error} disabled={busy} onChange={value => { setCode(value); setError(null); if (value.length === 6) void verify(value); }} />
      <Button className="h-11 w-full" type="submit" loading={busy} loadingText="Please wait…" disabled={code.length !== 6}>Verify code</Button>
    </form>
    <p className="text-center text-sm text-muted-foreground">No email after a minute? Check your Spam, Promotions or Updates folder. Codes come from JobsAnytime.</p>
    <Button variant="outline" className="h-11 w-full" disabled={busy || seconds > 0} onClick={() => void resend()}>{seconds > 0 ? `Send a new code in ${seconds}s` : "Send a new code"}</Button>
  </div>;
}