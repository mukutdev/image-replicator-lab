import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { AuthField, AuthLayout, emailOk, GoogleButton, OrDivider } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/login")({
  head: () => pageHead("Sign in", "Sign in to your JobsAnytime candidate or employer account."),
  component: LoginPage,
});

function LoginPage() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<{ email?: string; pw?: string }>({});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof err = {};
    if (!email.trim()) next.email = "Enter your email";
    else if (!emailOk(email)) next.email = "That doesn't look like a valid email";
    if (!pw) next.pw = "Enter your password";
    setErr(next);
    if (!next.email && !next.pw) toast("Sign in will work once accounts are connected");
  };

  return (
    <AuthLayout>
      <h1 className="text-2xl font-bold text-ink">Welcome back</h1>
      <p className="mt-1 text-muted-foreground">Sign in to see your matches and messages.</p>
      <div className="mt-8"><GoogleButton /></div>
      <div className="my-6"><OrDivider /></div>
      <form onSubmit={submit} noValidate className="space-y-4">
        <AuthField id="email" label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={setEmail} error={err.email} />
        <AuthField id="password" label="Password" type="password" autoComplete="current-password" placeholder="Your password" value={pw} onChange={setPw} error={err.pw}
          extra={<Link to="/forgot-password" className="text-xs font-medium text-primary hover:text-primary-hover">Forgot password?</Link>} />
        <Button type="submit" size="lg" className="h-11 w-full">Sign in</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to JobsAnytime? <Link to="/signup" className="font-medium text-primary hover:text-primary-hover">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
