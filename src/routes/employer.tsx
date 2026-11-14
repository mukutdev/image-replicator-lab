import { NameNotice } from "@/components/layout/NameNotice";
import { displayName } from "@/lib/display-name";
import { visibleNavigation } from "@/config/features";
import { Contact, Gift, Mic, Plus, Settings, UsersRound } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { employerSoon } from "@/lib/employer-launch";
import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { PausedBlock, PausedNotice, useSignOut } from "@/components/layout/AccountChrome";
import { requireRole } from "@/lib/auth";
import { getMyCompany } from "@/lib/db/companies";
import { employerDashboardQuery } from "@/lib/db/dashboards";
import { listEmployerApplicants } from "@/lib/db/applications";
import { unreadMessagesQuery } from "@/lib/messaging";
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

export const employerNavItems: DashboardNavItem[] = [
  { to: "/employer", label: "Dashboard", icon: LayoutDashboard },
  { section: "Hiring", to: "/employer/jobs", label: "Your jobs", icon: Briefcase },
  { section: "Hiring", to: "/employer/applicants", label: "Applicants", icon: UsersRound },
  { section: "Hiring", to: "/employer/interviews", label: "Candidate screening", icon: Mic, tooltip: "Pick a job to open its screening setup" },
  { section: "Hiring", to: "/employer/messages", label: "Messages", icon: MessageSquare },
  { section: "Find talent", to: "/employer/matches", label: "Suggested candidates", icon: Sparkles, tooltip: "People who match your live jobs" },
  { section: "Find talent", to: "/employer/candidates", label: "Find candidates", icon: Search, tooltip: "Search all job seekers" },
  { section: "Find talent", to: "/employer/recruit", label: "Recruit", icon: Megaphone },
  { section: "Business", to: "/employer/clients", label: "Clients", icon: Contact },
  { section: "Business", to: "/employer/referrals", label: "Referral bonuses", icon: Gift },
  { section: "Business", to: "/employer/billing", label: "Billing", icon: CreditCard },
  { section: "Account", to: "/employer/company", label: "Company profile", icon: Building2 },
  { section: "Account", to: "/employer/settings", label: "Settings", icon: Settings },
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
  const applicantsPage = pathname === "/employer/applicants";
  const newApplicants = useQuery({
    ...employerDashboardQuery(session.userId),
    enabled: !applicantsPage,
  });
  const applicants = useQuery({ queryKey: ["employer", "applicants", session.userId, "all"], queryFn: () => listEmployerApplicants(), enabled: applicantsPage });
  const count = applicantsPage ? applicants.data?.filter(a => a.status === "applied").length : newApplicants.data?.counts.applicants_new;
  const unread = useQuery(unreadMessagesQuery(session.userId));
  const items = visibleNavigation(employerNavItems).filter((n) => n.to !== "/employer/clients" || company.account_type === "agency").map((n) => ({
    ...n,
    soon: !!employerSoon(String(n.to)),
    ...(n.to === "/employer/applicants" && count !== undefined ? { badge: count } : {}),
    ...(n.to === "/employer/messages" && unread.data ? { badge: unread.data } : {}),
  }));
  return (
    <DashboardLayout
      workspaceLabel="Employer"
      navItems={items}
      userName={displayName(session.fullName, company.name)}
      userRole={company.name}
      settingsTo="/employer/settings"
      userId={session.userId}
      primaryAction={session.suspended ? undefined : { to: "/employer/jobs/new", label: "Post a job", icon: Plus }}
      mobileTabs={["/employer", "/employer/jobs", "/employer/applicants", "/employer/messages"]}
      quickActions={[
        { to: "/employer/jobs/new", label: "Post a job", icon: Plus },
        { to: "/employer/candidates", label: "Find candidates", icon: Search },
        { to: "/employer/recruit", label: "Recruit with AI", icon: Megaphone },
      ]}
      onSignOut={signOut} signingOut={signingOut}
      notice={<>{session.suspended ? <PausedNotice /> : null}<NameNotice name={session.fullName} settingsTo="/employer/settings" /></>}
    >
      {blocked ? <PausedBlock what="post jobs" /> : <Outlet />}
    </DashboardLayout>
  );
}
