import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Briefcase, Building2, Check } from "lucide-react";
import { toast } from "sonner";
import { AuthField, AuthLayout, emailOk, GoogleButton, OrDivider } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { setEmployerType, type EmployerType } from "@/lib/employer-account";

export const Route = createFileRoute("/signup")({
  head: () => pageHead("Create your account", "Join JobsAnytime to find work or hire across Jewish communities nationwide."),
  component: SignupPage,
});

type Role = "seeker" | "employer";
const roles = [
  {
    id: "seeker" as const,
    icon: Briefcase,
    title: "I'm looking for a job",
    text: "Get matched with jobs that fit you and receive alerts by WhatsApp.",
  },
  {
    id: "employer" as const,
    icon: Building2,
    title: "I'm hiring",
    text: "Post a job and let AI find the right candidates for you.",
  },
];

function SignupPage() {
  const [role, setRole] = useState<Role | null>(null);
  const [step, setStep] = useState<0 | 1>(0);
  const [etype, setEtype] = useState<EmployerType>("company");
  const [f, setF] = useState({ name: "", email: "", pw: "" });
  const [err, setErr] = useState<Partial<Record<keyof typeof f, string>>>({});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n: typeof err = {};
    if (!f.name.trim()) n.name = "Enter your name";
    if (!f.email.trim()) n.email = "Enter your email";
    else if (!emailOk(f.email)) n.email = "That doesn't look like a valid email";
    if (f.pw.length < 8) n.pw = "Use at least 8 characters";
    setErr(n);
    if (!Object.keys(n).length) { if (role === "employer") setEmployerType(etype); toast("Sign up will work once accounts are connected"); }
  };

  return (
    <AuthLayout active={role ?? undefined}>
      {step === 0 ? (
        <>
          <h1 className="text-2xl font-bold text-ink">Welcome to JobsAnytime</h1>
          <p className="mt-1 text-muted-foreground">What are you looking to do?</p>
          <div role="radiogroup" className="mt-8 grid gap-3">
            {roles.map((r) => {
              const on = role === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setRole(r.id)}
                  className={cn(
                    "flex items-start gap-4 rounded-xl border-2 p-5 text-left transition-colors",
                    on ? "border-primary bg-primary/5" : "border-border hover:border-primary/40",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-12 shrink-0 items-center justify-center rounded-lg",
                      on ? "bg-primary text-primary-foreground" : "bg-muted text-ink",
                    )}
                  >
                    <r.icon className="size-6" />
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold text-ink">{r.title}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{r.text}</span>
                  </span>
                  <span
                    className={cn(
                      "mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border",
                      on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                    )}
                  >
                    {on ? <Check className="size-3" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
          <Button size="lg" className="mt-6 h-11 w-full" disabled={!role} onClick={() => setStep(1)}>
            Continue
          </Button>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setStep(0)}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="size-4" />
            Change choice
          </button>
          <h1 className="mt-4 text-2xl font-bold text-ink">Create your account</h1>
          <p className="mt-1 text-muted-foreground">
            {role === "employer" ? "Create your employer account." : "Create your free candidate account."}
          </p>
          <div className="mt-8">
            <GoogleButton />
          </div>
          <div className="my-6">
            <OrDivider />
          </div>
          <form onSubmit={submit} noValidate className="space-y-4">
            {role === "employer" ? (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-ink">Are you hiring for your own company, or for clients (recruiting agency)?</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {([["company", "My own company"], ["agency", "Clients (recruiting agency)"]] as const).map(([v, l]) => (
                    <button key={v} type="button" role="radio" aria-checked={etype === v} onClick={() => setEtype(v)}
                      className={cn("rounded-lg border px-3 py-2.5 text-left text-sm font-medium", etype === v ? "border-primary bg-primary/5 text-ink" : "border-border text-muted-foreground")}>{l}</button>
                  ))}
                </div>
              </fieldset>
            ) : null}
            <AuthField
              id="name"
              label="Full name"
              autoComplete="name"
              placeholder="Your name"
              value={f.name}
              onChange={(v) => setF({ ...f, name: v })}
              error={err.name}
            />
            <AuthField
              id="email"
              label={role === "employer" ? "Work email" : "Email"}
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={f.email}
              onChange={(v) => setF({ ...f, email: v })}
              error={err.email}
            />
            <AuthField
              id="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={f.pw}
              onChange={(v) => setF({ ...f, pw: v })}
              error={err.pw}
            />
            <Button type="submit" size="lg" className="h-11 w-full">
              Create account
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              By continuing you agree to our Terms and Privacy Policy.
            </p>
          </form>
        </>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-primary hover:text-primary-hover">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
