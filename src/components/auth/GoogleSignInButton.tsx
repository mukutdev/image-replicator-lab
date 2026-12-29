import { useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useFeatureStrict } from "@/lib/feature-switches";
import { rememberReturnTo } from "@/lib/auth";

/** B3: "Continue with Google" (Sign in + Sign up). Hidden unless the google_sign_in feature switch is ON — unlike other switches this one stays off while loading or when the read fails. */
export function GoogleSignInButton({ label = "Continue with Google" }: { label?: string }) {
  const on = useFeatureStrict("google_sign_in");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!on) return null;
  const go = async () => {
    setBusy(true); setErr(null);
    // Aron #12: keep where the person was going (posting a job, candidate search…) through the Google round trip.
    try { const back = new URLSearchParams(window.location.search).get("redirect"); if (back) rememberReturnTo(back); } catch { /* ignore */ }
    // New Google users pick Job seeker / Employer on /welcome; returning users are sent on to their dashboard from there.
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/welcome` } });
    if (error) { setErr("Google sign-in isn't available right now. Please use your email instead."); setBusy(false); }
  };
  return (
    <div className="mt-6">
      {err ? <p role="alert" className="mb-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{err}</p> : null}
      <Button type="button" variant="outline" size="lg" className="h-11 w-full gap-2" loading={busy} loadingText="Opening Google…" onClick={() => void go()}>
        <GoogleMark />{label}
      </Button>
      <div className="mt-6 flex items-center gap-3 text-xs text-muted-foreground" aria-hidden><span className="h-px flex-1 bg-border" />or use your email<span className="h-px flex-1 bg-border" /></div>
    </div>
  );
}

/** Google "G" mark (brand colours are required by Google's sign-in guidelines). */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
