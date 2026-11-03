import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SHOW_UPCOMING } from "@/config/features";

export function AccountSummary({ className }: { className?: string; compact?: boolean }) {
  if (!SHOW_UPCOMING) return null;
  return <section className={cn("rounded-lg border border-border bg-surface p-5", className)}>
    <div className="flex items-center justify-between gap-3"><h2 className="font-semibold text-ink">Paid plans</h2><span className="rounded bg-muted px-2 py-1 text-xs text-muted-foreground">Coming soon</span></div>
    <p className="mt-2 text-sm text-muted-foreground">Paid posts go live once payments launch.</p>
    <Button asChild variant="outline" className="mt-4"><Link to="/employer/billing">Billing</Link></Button>
  </section>;
}
