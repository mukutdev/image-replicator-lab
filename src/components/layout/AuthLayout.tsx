import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AlertCircle, Check, Eye, EyeOff, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { PageTransition, StepIndicator } from "@/components/motion/Motion";

/** Split auth layout: form left, navy value panel right (desktop only). */
export function AuthLayout({
  children,
  active,
  step,
}: {
  children: ReactNode;
  active?: "seeker" | "employer" | undefined;
  /** Sign-up flow step (1 account, 2 confirm email, 3 get started). */
  step?: 1 | 2 | 3 | undefined;
}) {
  return (
    <div className="grid min-h-dvh bg-surface lg:grid-cols-2">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link to="/" aria-label="JobsAnytime home" className="inline-flex">
          <BrandLogo className="h-9" />
        </Link>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          {step ? <StepIndicator step={step} /> : null}
          <PageTransition variant={step ? "step" : "page"} className="relative">{children}</PageTransition>
        </main>
        <p className="text-xs text-muted-foreground">© 2026 JobsAnytime</p>
      </div>
      <aside className="relative hidden overflow-hidden bg-ink p-12 text-ink-foreground lg:flex lg:flex-col lg:justify-center">
        <div className="bg-grid absolute inset-0 opacity-60" aria-hidden />
        <div className="relative mx-auto w-full max-w-md">
          <p className="font-mono text-xs uppercase tracking-widest text-accent-cyan">
            AI recruiting · Jewish communities nationwide
          </p>
          <h2 className="mt-4 text-[2rem] font-bold leading-tight text-ink-foreground">
            Jobs find the right people. <span className="text-gradient">People find the right jobs.</span>
          </h2>

          <div className="mt-10 space-y-6">
            <PanelBlock label="For job seekers" on={active === "seeker"} dimmed={active === "employer"}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink">Showroom Sales Associate</p>
                  <p className="text-sm text-muted-foreground">Lakewood Home Furnishings</p>
                </div>
                <span className="shrink-0 rounded-full bg-match-strong px-2.5 py-0.5 text-xs font-semibold text-match-strong-foreground">
                  Strong Match
                </span>
              </div>
              <p className="nums mt-3 flex items-center gap-3 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <MapPin className="size-4" />
                  Lakewood, NJ
                </span>
                <span className="font-semibold text-ink">$48K – $60K</span>
              </p>
              <ul className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
                {["3 years retail experience", "Lives 2 miles away", "Salary fits your range"].map((r) => (
                  <li key={r} className="flex items-center gap-2">
                    <Check className="size-4 text-match-strong-foreground" />
                    {r}
                  </li>
                ))}
              </ul>
            </PanelBlock>

            <PanelBlock label="For employers" on={active === "employer"} dimmed={active === "seeker"}>
              <p className="font-semibold text-ink">We found candidates for you</p>
              <p className="nums mt-1 text-sm text-muted-foreground">
                Showroom Sales Associate · <span className="font-semibold text-ink">23</span> matches ·{" "}
                <span className="font-semibold text-ink">8</span> strong
              </p>
              <ul className="mt-4 space-y-2.5 border-t border-border pt-4">
                {[
                  { name: "Sarah Lieberman", title: "Retail Sales Lead", initials: "SL" },
                  { name: "Moshe Katz", title: "Sales Associate", initials: "MK" },
                ].map((c) => (
                  <li key={c.name} className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-ink">
                      {c.initials}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{c.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{c.title}</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-match-strong px-2 py-0.5 text-[11px] font-semibold text-match-strong-foreground">
                      Strong Match
                    </span>
                  </li>
                ))}
              </ul>
            </PanelBlock>
          </div>
        </div>
      </aside>
    </div>
  );
}

/** White card on the navy panel; lit up when that side of the platform is chosen. */
function PanelBlock({
  label,
  on,
  dimmed,
  children,
}: {
  label: string;
  on: boolean;
  dimmed: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <p
        className={cn(
          "mb-2 font-mono text-[11px] uppercase tracking-widest transition-colors",
          on ? "text-accent-cyan" : "text-ink-foreground/60",
        )}
      >
        {label}
      </p>
      <div
        className={cn(
          "rounded-xl bg-surface p-5 text-foreground shadow-xl transition-all duration-300",
          on && "-translate-y-0.5 ring-2 ring-primary",
          dimmed && "opacity-45",
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function AuthField({
  id,
  label,
  type = "text",
  value,
  onChange,
  error,
  placeholder,
  autoComplete,
  extra,
  hint,
}: {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | undefined;
  placeholder?: string;
  autoComplete?: string;
  extra?: ReactNode;
  /** Rule text shown under the field while there is no error. */
  hint?: ReactNode;
}) {
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </Label>
        {extra}
      </div>
      <div className="relative">
        <Input
          id={id}
          type={isPw && show ? "text" : type}
          value={value}
          maxLength={255}
          placeholder={placeholder}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          className={cn("h-11", isPw && "pr-10", error && "border-destructive focus-visible:ring-destructive/30")}
        />
        {isPw ? (
          <button
            type="button"
            onClick={() => setShow(!show)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center text-muted-foreground hover:text-ink"
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        ) : null}
      </div>
      {error ? (
        <p id={`${id}-err`} className="flex items-center gap-1 text-xs font-medium text-destructive">
          <AlertCircle className="size-3.5" />
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

export function GoogleButton({ label = "Continue with Google" }: { label?: string }) {
  return (
    <Button type="button" variant="outline" className="h-11 w-full gap-3">
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
        <path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2-1.9 3.2-4.7 3.2-8z" />
        <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1-3.7 1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
        <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8l3.7-2.8z" />
        <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
      </svg>
      {label}
    </Button>
  );
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      or<span className="h-px flex-1 bg-border" />
    </div>
  );
}

export const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
