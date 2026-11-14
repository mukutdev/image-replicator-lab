import { createFileRoute } from "@tanstack/react-router";
import { Gift, LayoutDashboard } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useSignOut } from "@/components/layout/AccountChrome";
import { MyReferrals } from "@/components/referrals/ReferralPages";
import { requireSignedIn, homeFor } from "@/lib/auth";
import { displayName } from "@/lib/display-name";
import { pageHead } from "@/lib/seo";
import { candidateNavItems } from "./candidate";
import { employerNavItems } from "./employer";
import { adminNavItems } from "./admin";
import { visibleNavigation } from "@/config/features";

export const Route = createFileRoute("/referrals")({ ssr: false, beforeLoad: ({ location, context }) => requireSignedIn(location.href, context.queryClient), head: () => pageHead("My referrals", "Your referral links and bonuses paid directly by employers."), component: ReferralsPage });
function ReferralsPage() {
  const { session } = Route.useRouteContext();
  const { signOut, signingOut } = useSignOut();
  const employer = session.roles.includes("employer");
  const admin = session.roles.includes("admin");
  const nav = admin ? adminNavItems : employer ? employerNavItems : session.roles.includes("candidate") ? candidateNavItems : [{ to: homeFor(session.roles) as "/welcome", label: "Dashboard", icon: LayoutDashboard }];
  return <DashboardLayout title={admin ? "Admin console" : employer ? "Employer workspace" : "Job seeker workspace"} navItems={visibleNavigation([...nav.filter(n => n.to !== "/referrals"), { to: "/referrals", label: "Referrals", icon: Gift }])} userName={displayName(session.fullName)} userRole={admin ? "Admin" : employer ? "Employer" : "Job seeker"} userId={session.userId} settingsTo={admin ? "/admin/settings" : employer ? "/employer/settings" : "/candidate/settings"} onSignOut={signOut} signingOut={signingOut}><MyReferrals userId={session.userId} /></DashboardLayout>;
}