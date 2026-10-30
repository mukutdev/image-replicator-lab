import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BILLING_LABEL, findPlan, fmtDate } from "@/config/plans";
import { postsLeftToday, useAccount } from "@/lib/employer-account";

/** Credits left (packs) or "Posts today: X of Y" (daily plans), plus plan name and renewal date. */
export function AccountSummary({ className, compact }: { className?: string; compact?: boolean }) {
  const a = useAccount();
  const plan = a.plan ? findPlan(a.plan.id) : null;
  return (
    <section className={cn("rounded-xl border border-border bg-surface p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{plan ? "Current plan" : "Job pack credits"}</p>
        <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-ink">{plan ? `${plan.name} · ${BILLING_LABEL[a.plan!.billing]}` : "Pay per post"}</span>
      </div>
      <div className={cn("nums mt-3 grid gap-3", compact ? "sm:grid-cols-3" : "")}>
        {plan ? (
          <>
            <p className="text-sm text-ink"><b>Posts today: {plan.postsPerDay - postsLeftToday(a)} of {plan.postsPerDay}</b>, resets at midnight</p>
            <p className="text-sm text-muted-foreground">{a.plan!.billing === "auto" ? "Renews" : "Ends"} {fmtDate(a.plan!.renews)}</p>
          </>
        ) : null}
        <p className="text-sm text-ink"><b>{a.credits}</b> pack credit{a.credits === 1 ? "" : "s"} left</p>
      </div>
      {!plan ? (
        <div className="mt-4 rounded-lg bg-primary/5 p-3 text-sm text-ink">
          Monthly plans add daily posts plus candidate search and contacting.
          <Button asChild variant="outline" size="sm" className="mt-3 w-full sm:w-auto"><Link to="/employer/billing">See plans</Link></Button>
        </div>
      ) : null}
    </section>
  );
}
