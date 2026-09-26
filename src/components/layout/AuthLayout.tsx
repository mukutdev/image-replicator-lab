import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AlertCircle, Check, Eye, EyeOff, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Split auth layout: form left, navy value panel right (desktop only). */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-surface lg:grid-cols-2">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link to="/" className="text-xl font-bold tracking-tight text-ink">
          Jobs<span className="text-gradient">Anytime</span>
        </Link>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</main>
        <p className="text-xs text-muted-foreground">© 2026 JobsAnytime · NY & NJ</p>
      </div>
      <aside className="relative hidden overflow-hidden bg-ink p-12 text-ink-foreground lg:flex lg:flex-col lg:justify-center">
        <div className="bg-grid absolute inset-0 opacity-60" aria-hidden />
        <div className="relative mx-auto max-w-md">
          <p className="font-mono text-xs uppercase tracking-widest text-accent-cyan">Smarter job search · NY & NJ</p>
          <h2 className="mt-4 text-[2rem] font-bold leading-tight text-ink-foreground">
            The right job finds you. <span className="text-gradient">Not the other way around.</span>
          </h2>
          <p className="mt-4 text-ink-foreground/70">
            We read every job and every profile, then send you only the matches worth your time — on email or WhatsApp.
          </p>
          <div className="mt-10 rounded-xl bg-surface p-5 text-foreground shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-ink">Showroom Sales Associate</p>
                <p className="text-sm text-muted-foreground">Lakewood Home Furnishings</p>
              </div>
              <span className="shrink-0 rounded-full bg-match-strong px-2.5 py-0.5 text-xs font-semibold text-match-strong-foreground">Strong Match</span>
            </div>
            <p className="nums mt-3 flex items-center gap-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><MapPin className="size-4" />Lakewood, NJ</span>
              <span className="font-semibold text-ink">$48K – $60K</span>
            </p>
            <ul className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
              {["3 years retail experience", "Lives 2 miles away", "Salary fits your range"].map((r) => (
                <li key={r} className="flex items-center gap-2"><Check className="size-4 text-match-strong-foreground" />{r}</li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
    </div>
  );
}

export function AuthField({
  id, label, type = "text", value, onChange, error, placeholder, autoComplete, extra,
}: {
  id: string; label: string; type?: string; value: string; onChange: (v: string) => void;
  error?: string | undefined; placeholder?: string; autoComplete?: string; extra?: ReactNode;
}) {
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label htmlFor={id} className="text-sm font-medium text-ink">{label}</Label>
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
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-ink">
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        ) : null}
      </div>
      {error ? (
        <p id={`${id}-err`} className="flex items-center gap-1 text-xs font-medium text-destructive"><AlertCircle className="size-3.5" />{error}</p>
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
      <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
    </div>
  );
}

export const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
