import { SHOW_UPCOMING } from "@/config/features";
import { useEffect, useState } from "react";
import { Bell, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSessionInfo } from "@/lib/auth";
import { createJobAlert, emptyAlertFilters, type AlertFilters, type AlertFrequency, type AlertTarget } from "@/lib/db/alerts";
import { AlertMoreFilters } from "./AlertMoreFilters";
import { friendlyError } from "@/lib/db/errors";

type Result = { kind: "pending" | "active" | "already"; label?: string | undefined } | null;

/**
 * "Get alerts for jobs like this" signup box. Creates a real alert via create_job_alert.
 * dark = on the ink card (job page sidebar); light = inside dialogs / light surfaces.
 */
export function JobAlertBox({ target, dark = false, heading = "Get alerts for jobs like this", subtext }: {
  target: AlertTarget;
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

  // One click for signed-in users: prefill their account email.
  const accountEmail = session.data?.email ?? "";
  useEffect(() => {
    if (accountEmail) setEmail((e) => e || accountEmail);
  }, [accountEmail]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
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
    <form onSubmit={submit} className={cn("relative overflow-hidden rounded-2xl p-6", dark ? "bg-ink text-ink-foreground" : "border border-border bg-surface")}>
      {dark ? <div className="absolute inset-0 bg-grid" aria-hidden /> : null}
      <div className="relative">
        <span className={cn("flex size-10 items-center justify-center rounded-xl", dark ? "bg-ink-foreground/10" : "bg-primary/10")}>
          <Bell className={cn("size-5", dark ? "text-accent-cyan" : "text-primary")} aria-hidden />
        </span>
        <p className={cn("mt-4 font-semibold", !dark && "text-ink")}>{heading}</p>
        {subtext ? <p className={cn("mt-1 text-sm", dark ? "text-ink-foreground/65" : "text-muted-foreground")}>{subtext}</p> : null}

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
                      : dark ? "text-ink-foreground/60 hover:text-ink-foreground" : "text-muted-foreground hover:text-ink",
                  )}
                >
                  {f === "daily" ? "Daily" : "Instant"}
                </button>
              ))}
            </div>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email"
              aria-label="Email for job alerts"
              className={cn(
                "mt-3 h-11 w-full rounded-lg border px-3 text-sm outline-none",
                dark
                  ? "border-ink-foreground/15 bg-ink-foreground/5 text-ink-foreground placeholder:text-ink-foreground/40 focus:border-accent-cyan"
                  : "border-border bg-background text-ink placeholder:text-muted-foreground focus:border-primary",
              )}
            />
            <AlertMoreFilters value={filters} onChange={setFilters} dark={dark} />
            <Button
              type="submit"
              disabled={busy}
              variant={dark ? "outline" : "default"}
              className={cn(
                "mt-3 h-11 w-full",
                dark && "border-ink-foreground/20 bg-transparent text-ink-foreground hover:bg-ink-foreground/10 hover:text-ink-foreground",
              )}
            >
              {busy ? "Creating…" : "Create alert"}
            </Button>
            {SHOW_UPCOMING ? <p className={cn("mt-3 text-xs", dark ? "text-ink-foreground/50" : "text-muted-foreground")}>WhatsApp alerts coming soon.</p> : null}
          </>
        )}
      </div>
    </form>
  );
}
