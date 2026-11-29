import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { usePricing } from "@/config/plans";
import { getMyCompany } from "@/lib/db/companies";
import { canUpgradeToFeatured, startUpgradeCheckout, upgradeButtonLabel, upgradeableJobsQuery, type UpgradeCandidate } from "@/lib/featured-upgrade";

export function useUpgradeCheckout() {
  const [busyId, setBusyId] = useState<string | null>(null);
  const start = async (jobId: string) => {
    if (busyId) return;
    setBusyId(jobId);
    try { window.location.assign(await startUpgradeCheckout(jobId, window.location.origin)); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Payment couldn't be started. Please try again."); setBusyId(null); }
  };
  return { busyId, start };
}

export function useUpgradeLabel() {
  const pricing = usePricing();
  return upgradeButtonLabel(pricing.addOns.featuredUpgrade, pricing.addOns.featuredUpgradeLabel || "Upgrade");
}

/** Featured upgrade for one job (job preview); renders nothing when the job can't be upgraded. */
export function UpgradeFeaturedAction({ job, jobId, className }: { job: UpgradeCandidate; jobId: string; className?: string }) {
  const label = useUpgradeLabel();
  const { busyId, start } = useUpgradeCheckout();
  if (!canUpgradeToFeatured(job)) return null;
  return <Button size="sm" variant="outline" className={className} loading={busyId === jobId} loadingText="Opening checkout…" disabled={!!busyId} onClick={() => void start(jobId)}>
    <Star className="size-4 fill-featured text-featured" aria-hidden />{label}
  </Button>;
}

/** Billing card: eligible Standard jobs with an upgrade button; hidden when none. */
export function UpgradeJobsCard({ userId }: { userId: string }) {
  const company = useQuery({ queryKey: ["employer", "my-company", userId], queryFn: getMyCompany });
  const jobs = useQuery(upgradeableJobsQuery(userId, company.data?.id ?? ""));
  const label = useUpgradeLabel();
  const { busyId, start } = useUpgradeCheckout();
  if (!jobs.data?.length) return null;
  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2 className="flex items-center gap-2 text-h3 font-semibold text-ink"><Star className="size-4 fill-featured text-featured" aria-hidden />{label}</h2>
      <ul className="mt-3 divide-y divide-border">
        {jobs.data.map((j) => (
          <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span className="min-w-0 truncate font-medium text-ink">{j.title}</span>
            <Button size="sm" variant="outline" loading={busyId === j.id} loadingText="Opening checkout…" disabled={!!busyId} onClick={() => void start(j.id)}>{label}</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
