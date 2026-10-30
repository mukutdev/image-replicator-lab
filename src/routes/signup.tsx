import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Briefcase, Building2, Check } from "lucide-react";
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
    title: "Looking for work",
    text: "Get matched with jobs that fit you, with alerts by email or WhatsApp.",
  },
  {
    id: "employer" as const,
    icon: Building2,
    title: "Hiring",
    text: "Post a job and let AI find the right candidates for you.",
  },
];

function SignupPage() {
  const navigate = useNavigate();
  const [role, setRole] = useState<Role | null>(null);
  const [step, setStep] = useState<0 | 1>(0);
  const [etype, setEtype] = useState<EmployerType>("company");
  const [f, setF] = useState({ email: "", pw: "" });
  const [err, setErr] = useState<Partial<Record<keyof typeof f, string>>>({});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n: typeof err = {};
    if (!f.email.trim()) n.email = "Enter your email";
    else if (!emailOk(f.email)) n.email = "That doesn't look like a valid email";
    if (f.pw.length < 8) n.pw = "Use at least 8 characters";
    setErr(n);
    if (!Object.keys(n).length) setStep(1);
  };

  const finish = () => {
    if (role === "employer") { setEmployerType(etype); void navigate({ to: "/employer" }); }
    else void navigate({ to: "/candidate" });
  };

  return (
    <AuthLayout active={step === 1 ? role ?? undefined : undefined}>
      {step === 0 ? (
        <>
          <h1 className="text-2xl font-bold text-ink">Welcome to JobsAnytime</h1>
          <p className="mt-1 text-muted-foreground">Create your account. It only takes your email.</p>
          <div className="mt-8">
            <GoogleButton />
          </div>
          <div className="my-6">
            <OrDivider />
          </div>
          <form onSubmit={submit} noValidate className="space-y-4">
            <AuthField
              id="email"
              label="Email"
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
            <button
              type="button"
              onClick={() => toast("Magic links will work once accounts are connected")}
              className="w-full text-center text-sm font-medium text-primary hover:text-primary-hover"
            >
              Email me a sign-in link instead
            </button>
            <p className="text-center text-xs text-muted-foreground">
              By continuing you agree to our Terms and Privacy Policy.
            </p>
          </form>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold text-ink">What brings you here?</h1>
          <p className="mt-1 text-muted-foreground">You can change this later from your account.</p>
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
          {role === "employer" ? (
            <fieldset className="mt-4 space-y-2">
              <legend className="text-sm font-medium text-ink">Are you hiring for your own company, or for clients (recruiting agency)?</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {([["company", "My own company"], ["agency", "Clients (recruiting agency)"]] as const).map(([v, l]) => (
                  <button key={v} type="button" role="radio" aria-checked={etype === v} onClick={() => setEtype(v)}
                    className={cn("rounded-lg border px-3 py-2.5 text-left text-sm font-medium", etype === v ? "border-primary bg-primary/5 text-ink" : "border-border text-muted-foreground")}>{l}</button>
                ))}
              </div>
            </fieldset>
          ) : null}
          <Button size="lg" className="mt-6 h-11 w-full" disabled={!role} onClick={finish}>
            Continue
          </Button>
          <Link to="/" className="mt-4 block text-center text-sm font-medium text-muted-foreground hover:text-primary">
            Skip for now
          </Link>
        </>
      )}
      {step === 0 ? (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary hover:text-primary-hover">
            Sign in
          </Link>
        </p>
      ) : null}
    </AuthLayout>
  );
}
