import { useEffect, useState } from "react";
import { track } from "@/lib/site-analytics";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { AuthField, AuthLayout, emailOk } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { supabase } from "@/integrations/supabase/client";
import { friendlyAuthError, loadSignedInInfo, rememberReturnTo } from "@/lib/auth";
import { EmailCodeStep } from "@/components/auth/EmailCodeStep";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { acceptTeamInvites } from "@/lib/team";
import {
  CODE_RESEND_SECONDS,
  loginDestination,
  missingAccount,
  rememberSignupEmail,
} from "@/lib/email-code";
import { authSession } from "@/lib/auth-session";
import type { User } from "@supabase/supabase-js";
import { LOGIN_PREF_KEY, readLoginPref } from "@/lib/password-nudge";

function loginPref() {
  try {
    return readLoginPref(window.localStorage.getItem(LOGIN_PREF_KEY));
  } catch {
    return null;
  }
}
function saveLoginPref(method: "code" | "password", email: string) {
  try {
    window.localStorage.setItem(LOGIN_PREF_KEY, JSON.stringify({ method, email }));
  } catch {
    /* storage blocked */
  }
}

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
  const [mode, setMode] = useState<"code" | "password">("code");
  const [sent, setSent] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [notFound, setNotFound] = useState(false);
  // Opens the way the person signed in last time on this device (password users go straight to the password box).
  useEffect(() => {
    const pref = loginPref();
    if (pref) {
      // Aron #61: after signing out (shared computers) the email box starts empty; only the sign-in method is remembered.
      setMode(pref.method);
    }
  }, []);

  const finish = async (user: User, method: "code" | "password" = "code") => {
    track("login_completed", { source: "login", method });
    saveLoginPref(method, user.email ?? email.trim());
    if (method === "password" && user.user_metadata?.["password_set"] !== true)
      void supabase.auth.updateUser({ data: { password_set: true } });
    const info = await loadSignedInInfo(qc, user.id);
    if (!info) {
      await navigate({ to: "/" } as never);
      return;
    }
    // A job seeker invited to an employer team joins it on sign-in (employers and new users are handled on /welcome and /setup-company).
    if (
      info.roles.length &&
      !info.roles.includes("employer") &&
      !info.roles.includes("admin") &&
      (await acceptTeamInvites(qc)).joined > 0
    ) {
      await navigate({ to: "/employer" } as never);
      return;
    }
    // href keeps any ?query in the redirect (e.g. /employer/jobs/new?from=guest).
    await navigate({ href: loginDestination(info.roles, search.redirect) });
  };
  const sendCode = async () => {
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false },
    });
    if (error) throw error;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof err = {};
    if (!email.trim()) next.email = "Enter your email";
    else if (!emailOk(email)) next.email = "That doesn't look like a valid email";
    if (mode === "password" && !pw) next.pw = "Enter your password";
    setErr(next);
    setFormErr(null);
    if (next.email || next.pw) return;
    setBusy(true);
    setNotFound(false);
    try {
      if (mode === "code") {
        await sendCode();
        setEmail(email.trim());
        setResendAt(Date.now() + CODE_RESEND_SECONDS * 1000);
        setSent(true);
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: pw,
        });
        if (error) {
          setFormErr(friendlyAuthError(error));
          return;
        }
        if (data.session) authSession.set(data.session);
        if (data.user) await finish(data.user, "password");
      }
    } catch (error) {
      const missing =
        mode === "code" && missingAccount(error as { message?: string; code?: string });
      setNotFound(missing);
      setFormErr(
        missing
          ? "We couldn't find an account with this email."
          : mode === "code"
            ? "Couldn't send the code. Please try again in a minute."
            : "Couldn't open your account. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      {sent && mode === "code" ? (
        <EmailCodeStep
          email={email}
          resendAt={resendAt}
          onResend={sendCode}
          onResent={setResendAt}
          onDifferentEmail={() => {
            setSent(false);
            setFormErr(null);
          }}
          onVerified={(user) => finish(user)}
        />
      ) : (
        <>
          <h1 className="text-2xl font-bold text-ink">
            {mode === "code" ? "Sign in with a code" : "Welcome back"}
          </h1>
          {/* Walkthrough Dec 3: "Search Candidates — Free" landed here with a jobs-and-applications line that fit nobody new. */}
          {search.redirect?.startsWith("/employer/candidates") ? (
            <>
              <p className="mt-1 text-muted-foreground">
                Search candidates for free. Sign in, or create a free employer account — you don't
                need to post a job first.
              </p>
              <Button asChild variant="outline" className="mt-3 min-h-11 w-full">
                <Link
                  to="/signup"
                  search={{ as: "employer" }}
                  onClick={() => rememberReturnTo(search.redirect ?? "/employer/candidates")}
                >
                  Create a free employer account
                </Link>
              </Button>
            </>
          ) : (
            <p className="mt-1 text-muted-foreground">
              Sign in to manage your jobs and applications.
            </p>
          )}
          <GoogleSignInButton />
          <form onSubmit={submit} noValidate className="mt-8 space-y-4">
            {formErr ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                {formErr}
              </p>
            ) : null}
            {notFound ? (
              <Button asChild variant="link" className="min-h-11 px-0">
                <Link to="/signup" onClick={() => rememberSignupEmail(email.trim())}>
                  Create an account
                </Link>
              </Button>
            ) : null}
            <AuthField
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="Your email address"
              value={email}
              onChange={setEmail}
              error={err.email}
            />
            {mode === "password" ? (
              <AuthField
                id="password"
                label="Password"
                type="password"
                autoComplete="current-password"
                placeholder="Your password"
                value={pw}
                onChange={setPw}
                error={err.pw}
                extra={
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-primary hover:text-primary-hover"
                  >
                    Forgot password?
                  </Link>
                }
              />
            ) : null}
            <Button
              type="submit"
              size="lg"
              className="h-11 w-full"
              loading={busy}
              loadingText={mode === "code" ? "Sending your code…" : "Signing in…"}
            >
              {mode === "code" ? "Email me a code" : "Sign in"}
            </Button>
          </form>
        </>
      )}
      <Button
        variant="link"
        className="mt-4 min-h-11 w-full"
        disabled={busy}
        onClick={() => {
          setMode(mode === "code" ? "password" : "code");
          setFormErr(null);
          setNotFound(false);
          setErr({});
          setPw("");
        }}
      >
        {mode === "code" ? "Sign in with a password instead" : "Sign in with a code instead"}
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        By continuing, you agree to JobsAnytime&apos;s{" "}
        <Link
          to="/terms"
          target="_blank"
          className="font-medium text-primary underline-offset-2 hover:underline"
        >
          Terms
        </Link>{" "}
        and{" "}
        <Link
          to="/privacy"
          target="_blank"
          className="font-medium text-primary underline-offset-2 hover:underline"
        >
          Privacy Policy
        </Link>
        .
      </p>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {/* A fresh sign-up form: nothing typed here (or its errors) carries over. */}
        New to JobsAnytime?{" "}
        <Link to="/signup" className="font-medium text-primary hover:text-primary-hover">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
