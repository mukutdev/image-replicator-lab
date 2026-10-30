import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { findPlan, fmtDate, usePricing } from "@/config/plans";
import { useAccount } from "@/lib/employer-account";

/** Pack credits left, active posts x of 5, interviews used x of y, plus plan and renewal date. */
export function AccountSummary({ className, compact }: { className?: string; compact?: boolean }) {
  const a = useAccount();
  usePricing();
  const plan = a.plan ? findPlan(a.plan.id) : null;
  return (
    <section className={cn("rounded-xl border border-border bg-surface p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{plan ? "Current plan" : "Your account"}</p>
        <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-ink">{plan ? plan.name : "Pay per post"}</span>
      </div>
      <div className={cn("nums mt-3 grid gap-3", compact ? "sm:grid-cols-4" : "sm:grid-cols-2")}>
        <p className="text-sm text-ink"><b>{a.credits}</b> pack credit{a.credits === 1 ? "" : "s"} left</p>
        {plan && a.plan ? (
          <>
            <p className="text-sm text-ink">Active posts: <b>{a.plan.activePosts}{plan.maxActivePosts == null ? "" : ` of ${plan.maxActivePosts}`}</b>{plan.maxActivePosts == null ? " (unlimited)" : ""}</p>
            <p className="text-sm text-ink">Interviews used: <b>{a.plan.interviewsUsed} of {plan.interviews}</b></p>
            <p className="text-sm text-muted-foreground">Renews {fmtDate(a.plan.renews)}</p>
          </>
        ) : (
          <p className="text-sm text-ink">Free posts active: <b>{a.freeActive} of 1</b></p>
        )}
      </div>
      {!plan ? (
        <div className="mt-4 rounded-lg bg-primary/5 p-3 text-sm text-ink">
          Monthly plans add more active posts, pooled interviews and full distribution.
          <Button asChild variant="outline" size="sm" className="mt-3 w-full sm:w-auto"><Link to="/employer/billing">See plans</Link></Button>
        </div>
      ) : null}
    </section>
  );
}
