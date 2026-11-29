import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/db/errors";
import { paymentErrorMessage, PaymentsError } from "@/lib/payments";

type InvokeFn = (body: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
const invokePayments: InvokeFn = (body) => supabase.functions.invoke("payments", { body });

export type UpgradeCandidate = { post_type: string; status: string; expires_at?: string | null; expired?: boolean | null };
const UPGRADE_STATUSES = ["active", "pending_approval", "paused"];

/** Standard post that is live, in review or paused and not expired. */
export function canUpgradeToFeatured(j: UpgradeCandidate, now = Date.now()): boolean {
  if (j.post_type !== "standard" || !UPGRADE_STATUSES.includes(j.status) || j.expired) return false;
  return !j.expires_at || new Date(j.expires_at).getTime() > now;
}

export const upgradeButtonLabel = (price: number, label: string) => `${label} – $${Number.isInteger(price) ? price : price.toFixed(2)}`;
export const UPGRADE_SUCCESS = "Your job upgrade is complete";
export const UPGRADE_CANCELED = "Upgrade canceled — nothing was charged";

/** Starts the $-add-on checkout; returns the Stripe URL. Shows the function's own error text. */
export async function startUpgradeCheckout(jobId: string, origin: string, invoke: InvokeFn = invokePayments): Promise<string> {
  const { data, error } = await invoke({ action: "create_upgrade_checkout", job_id: jobId, origin, return_path: "/employer/jobs" });
  if (error) throw new PaymentsError(await paymentErrorMessage(error));
  const d = data as { url?: string; error?: string } | null;
  if (d?.error) throw new PaymentsError(d.error);
  if (!d?.url) throw new PaymentsError("Payment couldn't be started. Please try again.");
  return d.url;
}

/** The company's own Standard jobs that can still be upgraded (Billing card). */
export const upgradeableJobsQuery = (userId: string, companyId: string) => queryOptions({
  queryKey: ["employer", "jobs", "upgradeable", userId, companyId],
  queryFn: async () => {
    const rows = unwrap(await supabase.from("jobs").select("id, title, post_type, status, expires_at")
      .eq("company_id", companyId).eq("post_type", "standard").in("status", UPGRADE_STATUSES as never).order("created_at", { ascending: false }).limit(50)) ?? [];
    return rows.filter((j) => canUpgradeToFeatured(j));
  },
  enabled: !!companyId,
});
