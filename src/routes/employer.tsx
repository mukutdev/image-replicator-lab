import { Contact, UsersRound } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { employerSoon, newApplicantCount } from "@/lib/employer-launch";
import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { PausedBlock, PausedNotice, useSignOut } from "@/components/layout/AccountChrome";
import { requireRole } from "@/lib/auth";
import { getMyCompany } from "@/lib/db/companies";
import { listEmployerApplicants } from "@/lib/db/applications";
import {
  Briefcase,
  Building2,
  CreditCard,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Search,
  Sparkles,
} from "lucide-react";
import { DashboardLayout, type DashboardNavItem } from "@/components/layout/DashboardLayout";

const navItems: DashboardNavItem[] = [
  { to: "/employer", label: "Dashboard", icon: LayoutDashboard },
  { to: "/employer/jobs", label: "Your jobs", icon: Briefcase },
  { to: "/employer/applicants", label: "Applicants", icon: UsersRound },
  { to: "/employer/matches", label: "AI candidate matches", icon: Sparkles },
  { to: "/employer/candidates", label: "Search candidates", icon: Search },
  { to: "/employer/messages", label: "Messages", icon: MessageSquare },
  { to: "/employer/recruit", label: "Recruit", icon: Megaphone },
  { to: "/employer/company", label: "Company profile", icon: Building2 },
  { to: "/employer/clients", label: "Clients", icon: Contact },
  { to: "/employer/billing", label: "Billing", icon: CreditCard },
];

export const Route = createFileRoute("/employer")({
  ssr: false,
  beforeLoad: async ({ location, context }) => {
    const ctx = await requireRole("employer", location.href, context.queryClient);
    const company = await context.queryClient.fetchQuery({ queryKey: ["employer", "my-company", ctx.session.userId], queryFn: getMyCompany });
    if (!company) throw redirect({ to: "/setup-company" });
    return { ...ctx, company };
  },
  component: EmployerShell,
});

function EmployerShell() {
  const { session, company } = Route.useRouteContext();
  const { signOut, signingOut } = useSignOut();
  const { pathname } = useLocation();
  const blocked = session.suspended && pathname.startsWith("/employer/jobs/new");
  const newApplicants = useQuery({
    queryKey: ["employer", "applicants", "new-count"],
    queryFn: async () => newApplicantCount(await listEmployerApplicants(undefined, "applied")),
    refetchInterval: 60_000,
  });
  const items = navItems.map((n) => ({ ...n, soon: !!employerSoon(String(n.to)), ...(n.to === "/employer/applicants" ? { badge: newApplicants.data ?? 0 } : {}) }));
  return (
    <DashboardLayout
      title="Employer workspace"
      navItems={items}
      userName={session.fullName || session.email}
      userRole={company.name}
      notificationCount={newApplicants.data ?? 0}
      notificationTo="/employer/applicants"
      primaryAction={session.suspended ? undefined : { to: "/employer/jobs/new", label: "Post new job" }}
      onSignOut={signOut} signingOut={signingOut}
      notice={session.suspended ? <PausedNotice /> : null}
    >
      {blocked ? <PausedBlock what="post jobs" /> : <Outlet />}
    </DashboardLayout>
  );
}
