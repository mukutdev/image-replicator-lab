import type { ReactNode } from "react";
import { Check, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { BILLING_LABEL, JOB_PACKS, MONTHLY_INCLUDES, MONTHLY_PLANS, money, PACK_INCLUDES, perPost, type Billing, type MonthlyPlanId } from "@/config/plans";

export function BillingToggle({ value, onChange }: { value: Billing; onChange: (b: Billing) => void }) {
  return (
    <div role="radiogroup" aria-label="Billing" className="inline-flex rounded-full border border-border bg-surface p-1 text-sm">
      {(["flexible", "auto"] as const).map((b) => (
        <button key={b} type="button" role="radio" aria-checked={value === b} onClick={() => onChange(b)}
          className={cn("rounded-full px-4 py-1.5 font-semibold transition-colors", value === b ? "bg-ink text-ink-foreground" : "text-muted-foreground hover:text-ink")}>
          {BILLING_LABEL[b]}
        </button>
      ))}
    </div>
  );
}

export const billingHint = (b: Billing) => (b === "auto" ? "Renews every month. Cancel anytime." : "Month to month. No auto-renew.");

function Li({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return <li className={cn("flex gap-2", muted && "text-muted-foreground")}>{muted ? <Lock className="mt-0.5 size-4 shrink-0" /> : <Check className="mt-0.5 size-4 shrink-0 text-primary" />}{children}</li>;
}

/** One-time job packs. `action` renders the button for each pack. */
export function PackCards({ selected, action }: { selected?: string | null; action: (id: string) => ReactNode }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {JOB_PACKS.map((p) => (
        <div key={p.id} className={cn("flex flex-col rounded-xl border bg-surface p-5", selected === p.id ? "border-primary ring-2 ring-primary/30" : "border-border")}>
          <p className="text-sm font-semibold text-muted-foreground">Job pack</p>
          <h3 className="text-lg font-semibold text-ink">{p.posts} job post{p.posts > 1 ? "s" : ""}</h3>
          <p className="nums mt-3 text-3xl font-bold text-ink">{money(p.price)}</p>
          <p className="nums text-xs text-muted-foreground">One-time · {money(perPost(p))} per post</p>
          <ul className="mt-4 space-y-2 text-sm text-foreground">
            {PACK_INCLUDES.map((f) => <Li key={f}>{f}</Li>)}
            <Li muted>No candidate search or contacting</Li>
          </ul>
          <div className="flex-1" />
          <div className="mt-5">{action(p.id)}</div>
        </div>
      ))}
    </div>
  );
}

/** The two monthly plans, priced by the Flexible / Auto-renew toggle. */
export function MonthlyCards({ billing, selected, action }: { billing: Billing; selected?: MonthlyPlanId | null; action: (id: MonthlyPlanId) => ReactNode }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {MONTHLY_PLANS.map((p) => (
        <div key={p.id} className={cn("flex flex-col rounded-xl border bg-surface p-5 sm:p-6", selected === p.id ? "border-primary ring-2 ring-primary/30" : p.id === "recruiter" ? "border-2 border-primary/60" : "border-border")}>
          {p.id === "recruiter" ? <span className="mb-2 w-fit rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">For busy hiring</span> : null}
          <h3 className="text-lg font-semibold text-ink">{p.name}</h3>
          <p className="text-sm text-muted-foreground">{p.postsPerDay} new job post{p.postsPerDay > 1 ? "s" : ""} per day</p>
          <p className="nums mt-3 text-3xl font-bold text-ink">{money(p.prices[billing])}<span className="text-sm font-normal text-muted-foreground"> / month</span></p>
          <p className="text-xs text-muted-foreground">{BILLING_LABEL[billing]} · {billingHint(billing)}</p>
          <ul className="mt-4 space-y-2 text-sm text-foreground">
            {MONTHLY_INCLUDES.map((f) => <Li key={f}>{f === "New job posts every day" ? `${p.postsPerDay} new job post${p.postsPerDay > 1 ? "s" : ""} every day` : f}</Li>)}
          </ul>
          <div className="flex-1" />
          <div className="mt-5">{action(p.id)}</div>
        </div>
      ))}
    </div>
  );
}
