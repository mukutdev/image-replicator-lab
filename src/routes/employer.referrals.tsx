import { createFileRoute } from "@tanstack/react-router";
import { ReferralPayouts } from "@/components/referrals/ReferralPages";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/employer/referrals")({ head: () => pageHead("Referral bonuses", "Track and mark the referral bonuses you pay directly to referrers."), component: EmployerReferrals });
function EmployerReferrals() { const { session } = Route.useRouteContext(); return <ReferralPayouts userId={session.userId} />; }