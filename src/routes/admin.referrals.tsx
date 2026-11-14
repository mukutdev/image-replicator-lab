import { createFileRoute } from "@tanstack/react-router";
import { ReferralPayouts } from "@/components/referrals/ReferralPages";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/referrals")({ head: () => pageHead("Referral administration", "Manage referral settings, flags and payouts on JobsAnytime."), component: AdminReferrals });
function AdminReferrals() { const { session } = Route.useRouteContext(); return <ReferralPayouts userId={session.userId} admin />; }