import { useEffect, useRef } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ReferralPayouts } from "@/components/referrals/ReferralPages";
import { confirmPayment, PAYMENT_PROCESSING } from "@/lib/payments";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/referrals")({
  head: () => pageHead("Referrals", "Pay referral bonuses through JobsAnytime and track them."),
  validateSearch: (s: Record<string, unknown>): { referral?: string; session_id?: string } => ({
    ...(typeof s["referral"] === "string" ? { referral: s["referral"] } : {}),
    ...(typeof s["session_id"] === "string" ? { session_id: s["session_id"] } : {}),
  }),
  component: EmployerReferrals,
});

function EmployerReferrals() {
  const { session } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const handled = useRef(false);
  // C32: back from Stripe after paying a referral bonus.
  useEffect(() => {
    if (handled.current || !search.referral) return;
    handled.current = true;
    const clean = () => void navigate({ to: "/employer/referrals", search: {}, replace: true });
    if (search.referral === "canceled") { toast.info("Payment canceled — nothing was charged"); clean(); return; }
    if (search.referral !== "success" || !search.session_id) { clean(); return; }
    toast.loading(PAYMENT_PROCESSING, { id: "referral-payment" });
    confirmPayment(search.session_id)
      .then(() => toast.success("Bonus paid. We hold it for 30 days, then pay the referrer."))
      .catch((e) => toast.error(e instanceof Error ? e.message : "We couldn't confirm your payment. Please refresh in a moment."))
      .finally(() => { toast.dismiss("referral-payment"); void qc.invalidateQueries({ queryKey: ["employer", "referrals"] }); clean(); });
  }, [search.referral, search.session_id]);
  return <ReferralPayouts userId={session.userId} />;
}
