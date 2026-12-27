import { SHOW_UPCOMING } from "@/config/features";
import { useEffect, useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertCircle, Bell, Check } from "lucide-react";
import { WhatsAppIcon } from "@/components/jobsanytime/WhatsAppIcon";
import { emailOk } from "@/components/layout/AuthLayout";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSessionInfo } from "@/lib/auth";
import { createJobAlert, emptyAlertFilters, type AlertFilters, type AlertFrequency, type AlertTarget } from "@/lib/db/alerts";
import { AlertMoreFilters } from "./AlertMoreFilters";
import { activeCategories, categoryBySlug } from "@/config/categories";
import { marketsByState } from "@/mocks/markets";
import { friendlyError } from "@/lib/db/errors";

type Result = { kind: "pending" | "active" | "already"; label?: string | undefined } | null;

/**
 * "Get alerts for jobs like this" signup box. Creates a real alert via create_job_alert.
 * dark = on the ink card (job page sidebar); light = inside dialogs / light surfaces.
 */
export function JobAlertBox({ target: initialTarget, dark = false, heading = "Get alerts for jobs like this", subtext, chooseTarget = false, whatsapp = true }: {
  target: AlertTarget;
  /** Link to the /whatsapp join page under the box (Aron Dec 13). Off where a WhatsApp join button already sits next to it. */
  whatsapp?: boolean;
  /** Show Category and Location pickers (starting from `target`), e.g. in the /jobs alert dialog. */
  chooseTarget?: boolean;
  dark?: boolean;
  heading?: string;
  subtext?: string;
}) {
  const session = useSessionInfo();
  const [email, setEmail] = useState("");
  const [frequency, setFrequency] = useState<AlertFrequency>("daily");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [filters, setFilters] = useState<AlertFilters>(emptyAlertFilters);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [picked, setPicked] = useState<AlertTarget>(initialTarget);
  const target = chooseTarget ? picked : initialTarget;
  const fieldId = `job-alert-email-${useId()}`;

  // One click for signed-in users: prefill their account email.
  const accountEmail = session.data?.email ?? "";
  useEffect(() => {
    if (accountEmail) setEmail((e) => e || accountEmail);
  }, [accountEmail]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    // Same inline message style as the sign-in forms (no browser tooltip bubbles).
    const problem = alertEmailError(email);
    setEmailError(problem);
    if (problem) { document.getElementById(fieldId)?.focus(); return; }
    setBusy(true);
    setResult(null);
    try {
      const res = await createJobAlert(email, frequency, target, filters);
      setResult({ kind: res.already ? "already" : res.status === "active" ? "active" : "pending", label: res.label });
      toast.success(res.already ? "You already have this alert." : res.status === "active" ? "Alert created" : "Check your inbox to confirm your alert.");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className={cn("relative overflow-hidden rounded-2xl p-4 sm:p-6", dark ? "bg-ink text-ink-foreground" : "border border-border bg-surface")}>
      {dark ? <div className="absolute inset-0 bg-grid" aria-hidden /> : null}
      <div className="relative">
        <span className={cn("flex size-10 items-center justify-center rounded-xl", dark ? "bg-ink-foreground/10" : "bg-primary/10")}>
          <Bell className={cn("size-5", dark ? "text-accent-cyan" : "text-primary")} aria-hidden />
        </span>
        <p className={cn("mt-4 font-semibold", !dark && "text-ink")}>{heading}</p>
        {subtext ? <p className={cn("mt-1 text-sm", dark ? "text-ink-foreground/85" : "text-muted-foreground")}>{subtext}</p> : null}

        {result ? (
          <p className={cn("mt-4 flex items-start gap-2 rounded-lg p-3 text-sm font-medium", dark ? "bg-ink-foreground/10" : "bg-primary/5 text-ink")}>
            <Check className={cn("mt-0.5 size-4 shrink-0", dark ? "text-accent-cyan" : "text-primary")} aria-hidden />
            {result.kind === "pending"
              ? "Check your inbox to confirm your alert."
              : result.kind === "active"
                ? "Alert created ✓"
                : "You already have this alert."}
            {result.label ? <span className="mt-1 block text-xs font-normal opacity-80">{result.label}</span> : null}
          </p>
        ) : (
          <>
            <div className={cn("mt-4 grid grid-cols-2 gap-1 rounded-lg p-1", dark ? "bg-ink-foreground/10" : "bg-muted")} role="radiogroup" aria-label="Alert frequency">
              {(["daily", "instant"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={frequency === f}
                  onClick={() => setFrequency(f)}
                  className={cn(
                    "h-9 rounded-md text-sm font-semibold transition-colors",
                    frequency === f
                      ? dark ? "bg-ink-foreground text-ink" : "bg-surface text-ink shadow-sm"
                      : dark ? "text-ink-foreground/85 hover:text-ink-foreground" : "text-muted-foreground hover:text-ink",
                  )}
                >
                  {f === "daily" ? "Daily" : "Instant"}
                </button>
              ))}
            </div>
            <input
              id={fieldId}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); if (emailError) setEmailError(null); }}
              placeholder="Your email"
              aria-label="Email for job alerts"
              aria-invalid={!!emailError}
              aria-describedby={emailError ? `${fieldId}-err` : undefined}
              className={cn(
                "mt-3 h-11 w-full rounded-lg border px-3 text-sm",
                dark
                  ? "border-ink-foreground/30 bg-ink text-ink-foreground placeholder:text-ink-foreground/75 focus:border-accent-cyan"
                  : "border-input bg-background text-ink placeholder:text-muted-foreground focus:border-primary",
                emailError && (dark ? "border-danger-dot" : "border-destructive"),
              )}
            />
            {emailError ? (
              <p id={`${fieldId}-err`} className={cn("mt-1.5 flex items-center gap-1 text-xs font-medium", dark ? "text-ink-foreground" : "text-destructive")}>
                <AlertCircle className={cn("size-3.5 shrink-0", dark && "text-danger-dot")} aria-hidden />
                {emailError}
              </p>
            ) : null}
            {chooseTarget ? <AlertTargetPicker value={picked} onChange={setPicked} dark={dark} /> : null}
            <AlertMoreFilters value={filters} onChange={setFilters} dark={dark} />
            <Button
              type="submit"
              disabled={busy}
              className={cn(
                "mt-3 h-11 w-full",
                dark && "bg-hero-accent text-hero-accent-foreground hover:bg-hero-accent/90",
              )}
            >
              {busy ? "Creating…" : "Create alert"}
            </Button>
            {SHOW_UPCOMING ? <p className={cn("mt-3 text-xs", dark ? "text-ink-foreground/80" : "text-muted-foreground")}>WhatsApp alerts coming soon.</p> : null}
          </>
        )}
        {whatsapp ? (
          <Link to="/whatsapp" className={cn("mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline", dark ? "text-ink-foreground" : "text-primary")}>
            <WhatsAppIcon className="size-4 text-wa-green" />Prefer WhatsApp? Join our WhatsApp job group
          </Link>
        ) : null}
      </div>
    </form>
  );
}

/** Inline message for the alert email, or null when it can be sent. */
/** Aron #59: common domain typos (gmail.con, yahoo.cmo) never become alerts that bounce forever. */
const TYPO_TLD = /\.(con|cmo|ocm|vom|xom|comm)$/i;
export function alertEmailError(email: string): string | null {
  if (!email.trim()) return "Enter your email";
  if (!emailOk(email)) return "That doesn't look like a valid email";
  if (TYPO_TLD.test(email.trim())) return "Check the end of your email — did you mean .com?";
  return null;
}

/** Category (+ optional subcategory) and Location for a new alert; empty means "any". */
function AlertTargetPicker({ value, onChange, dark }: { value: AlertTarget; onChange: (v: AlertTarget) => void; dark: boolean }) {
  const id = useId();
  const label = cn("text-xs font-medium", dark ? "text-ink-foreground/85" : "text-muted-foreground");
  const field = cn("mt-1 h-10 w-full rounded-lg border px-2 text-sm", dark ? "border-ink-foreground/30 bg-ink text-ink-foreground" : "border-input bg-background text-ink");
  const subs = value.categorySlug ? categoryBySlug(value.categorySlug)?.subcategories ?? [] : [];
  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <div>
        <label htmlFor={`${id}-cat`} className={label}>Category</label>
        <select id={`${id}-cat`} className={field} value={value.categorySlug ?? ""}
          onChange={(e) => onChange({ ...value, categorySlug: e.target.value || undefined, subcategorySlug: undefined })}>
          <option value="">Any category</option>
          {activeCategories().map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-loc`} className={label}>Location</label>
        <select id={`${id}-loc`} className={field} value={value.marketSlug ?? ""}
          onChange={(e) => onChange({ ...value, marketSlug: e.target.value || undefined })}>
          <option value="">Any location</option>
          {marketsByState().map((g) => <optgroup key={g.state} label={g.label}>{g.markets.map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}</optgroup>)}
        </select>
      </div>
      {subs.length > 1 ? (
        <div className="sm:col-span-2">
          <label htmlFor={`${id}-sub`} className={label}>Specialty <span className="font-normal">(optional)</span></label>
          <select id={`${id}-sub`} className={field} value={value.subcategorySlug ?? ""}
            onChange={(e) => onChange({ ...value, subcategorySlug: e.target.value || undefined })}>
            <option value="">Any in this category</option>
            {subs.map((sub) => <option key={sub.slug} value={sub.slug}>{sub.name}</option>)}
          </select>
        </div>
      ) : null}
    </div>
  );
}
