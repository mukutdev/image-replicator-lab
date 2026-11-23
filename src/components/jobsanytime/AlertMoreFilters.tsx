import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { ALERT_JOB_TYPES, MIN_PAY_NOTE, PAY_PERIODS, type AlertFilters, type PayPeriod } from "@/lib/db/alerts";

/** Collapsed "More filters" for job alerts: job type chips + minimum pay. */
export function AlertMoreFilters({ value, onChange, dark = false }: { value: AlertFilters; onChange: (v: AlertFilters) => void; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  const toggle = (t: string) => onChange({ ...value, employmentTypes: value.employmentTypes.includes(t) ? value.employmentTypes.filter((x) => x !== t) : [...value.employmentTypes, t] });
  const muted = dark ? "text-ink-foreground/65" : "text-muted-foreground";
  const field = dark ? "border-ink-foreground/15 bg-ink-foreground/5 text-ink-foreground" : "border-border bg-background text-ink";
  return (
    <div className="mt-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={cn("flex min-h-9 items-center gap-1 text-sm font-semibold", dark ? "text-ink-foreground" : "text-primary")}>
        More filters <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open ? (
        <div className="mt-2 space-y-3">
          <fieldset>
            <legend className={cn("text-xs font-medium", muted)}>Job type</legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ALERT_JOB_TYPES.map((t) => {
                const on = value.employmentTypes.includes(t.value);
                return <button key={t.value} type="button" aria-pressed={on} onClick={() => toggle(t.value)}
                  className={cn("min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors", on ? "border-primary bg-primary text-primary-foreground" : field)}>{t.label}</button>;
              })}
            </div>
          </fieldset>
          <div>
            <label htmlFor="alert-min-pay" className={cn("text-xs font-medium", muted)}>Minimum pay</label>
            <div className="mt-1.5 flex gap-2">
              <div className="relative flex-1">
                <span className={cn("pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm", muted)}>$</span>
                <input id="alert-min-pay" type="number" inputMode="decimal" min={0} step="any" value={value.minPay} onChange={(e) => onChange({ ...value, minPay: e.target.value })}
                  placeholder="Any" className={cn("h-10 w-full rounded-lg border pl-6 pr-2 text-sm outline-none focus:border-primary", field)} />
              </div>
              <select aria-label="Minimum pay period" value={value.minPayPeriod} onChange={(e) => onChange({ ...value, minPayPeriod: e.target.value as PayPeriod })}
                className={cn("h-10 rounded-lg border px-2 text-sm outline-none focus:border-primary", field)}>
                {PAY_PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>
            <p className={cn("mt-1 text-xs", muted)}>{MIN_PAY_NOTE}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
