import { ShellSkeleton } from "@/components/layout/ShellSkeleton";
import { PasswordNotice } from "@/components/layout/PasswordNotice";
import { NameNotice } from "@/components/layout/NameNotice";
import { displayName } from "@/lib/display-name";
import { visibleNavigation } from "@/config/features";
import { Contact, Gift, ListOrdered, Mic, Plus, Settings, UsersRound } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { employerSoon } from "@/lib/employer-launch";
import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { sendHiringHeadcount } from "@/lib/db/hiring";
import { PausedBlock, PausedNotice, useSignOut } from "@/components/layout/AccountChrome";
import { requireRole } from "@/lib/auth";
import { getMyCompany } from "@/lib/db/companies";
import { employerAttentionQuery } from "@/lib/employer-seen";
import { referralSettingsQuery } from "@/lib/referrals";
import { teamQuery } from "@/lib/team";
import { buildNav, otherWorkspaces } from "@/components/layout/nav-types";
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
  { section: "Hiring", to: "/employer/jobs", label: "Jobs", icon: Briefcase },
  { section: "Hiring", to: "/employer/applicants", label: "Applicants", icon: UsersRound },
  {
    section: "Hiring",
    to: "/employer/interviews",
    label: "Screening",
    icon: Mic,
    tooltip: "Pick a job to open its screening setup",
  },
  { section: "Hiring", to: "/employer/messages", label: "Messages", icon: MessageSquare },
  { section: "Hiring", to: "/employer/whatsapp-queue", label: "WhatsApp queue", icon: ListOrdered },
  {
    section: "Talent",
    to: "/employer/matches",
    label: "Matches",
    icon: Sparkles,
    tooltip: "People who match your live jobs",
  },
  {
    section: "Talent",
    to: "/employer/candidates",
    label: "Search candidates",
    icon: Search,
    tooltip: "Search all job seekers",
  },
  { section: "Talent", to: "/employer/recruit", label: "Recruit", icon: Megaphone },
  {
    section: "Business",
    to: "/employer/clients",
    label: "Clients",
    icon: Contact,
    visible: (c) => c.accountType === "agency",
  },
  {
    section: "Business",
    to: "/employer/referrals",
    label: "Referrals",
    icon: Gift,
    visible: (c) => !!c.referralsEnabled,
  },
  {
    section: "Business",
    to: "/employer/billing",
    label: "Billing",
    icon: CreditCard,
    visible: (c) => c.teamRole !== "member",
  },
  {
    section: "Account",
    to: "/employer/company",
    label: "Company",
    icon: Building2,
    visible: (c) => c.hasCompany !== false,
  },
  { section: "Account", to: "/employer/team", label: "Team", icon: UsersRound },
  { section: "Account", to: "/employer/settings", label: "Settings", icon: Settings },
];

export const Route = createFileRoute("/employer")({
  ssr: false,
  // Shell skeleton right away while sign-in context loads, never a blank page.
  pendingMs: 0,
  pendingComponent: ShellSkeleton,
  beforeLoad: async ({ location, context }) => {
    const ctx = await requireRole("employer", location.href, context.queryClient);
    const key = ["employer", "my-company", ctx.session.userId];
    // Seed from my_context() so sign-in context and company arrive in one request; edits still refresh via getMyCompany().
    if (ctx.session.company !== undefined && context.queryClient.getQueryData(key) === undefined)
      context.queryClient.setQueryData(key, ctx.session.company);
    const company = (await context.queryClient.fetchQuery({
      queryKey: key,
      queryFn: getMyCompany,
      staleTime: 60_000,
    })) as Awaited<ReturnType<typeof getMyCompany>>;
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
  const attention = useQuery(employerAttentionQuery(session.userId));
  const unread = useQuery(unreadMessagesQuery(session.userId));
  const referrals = useQuery(referralSettingsQuery());
  // "How many employees?" answer saved before sign-in: send once now that the company exists.
  useEffect(() => {
    void sendHiringHeadcount();
  }, [company.id]);
  const team = useQuery(teamQuery(session.userId));
  const ctx = {
    roles: session.roles,
    accountType: company.account_type,
    hasCompany: true,
    referralsEnabled: referrals.data?.enabled ?? false,
    teamRole: team.data?.my_role,
  };
  const items = buildNav(visibleNavigation(employerNavItems), ctx, {
    "/employer/applicants": attention.data?.new_applicants,
    "/employer/messages": unread.data,
  }).map((n) => ({ ...n, soon: !!employerSoon(String(n.to)) }));
  return (
    <DashboardLayout
      workspaceLabel="Employer"
      navItems={items}
      userName={displayName(session.fullName, company.name)}
      userRole={company.name}
      settingsTo="/employer/settings"
      userEmail={session.email}
      profileLink={{ to: "/employer/company", label: "Company" }}
      workspaces={otherWorkspaces(session.roles, "employer")}
      userId={session.userId}
      primaryAction={
        session.suspended
          ? undefined
          : { to: "/employer/jobs/new", label: "Post a job", icon: Plus }
      }
      mobileTabs={["/employer", "/employer/jobs", "/employer/applicants", "/employer/messages"]}
      quickActions={[
        { to: "/employer/jobs/new", label: "Post a job", icon: Plus },
        { to: "/employer/candidates", label: "Search candidates", icon: Search },
        { to: "/employer/recruit", label: "Recruit with AI", icon: Megaphone },
      ]}
      onSignOut={signOut}
      signingOut={signingOut}
      notice={
        <>
          {session.suspended ? <PausedNotice /> : null}
          <NameNotice name={session.fullName} settingsTo="/employer/settings" />
          <PasswordNotice settingsTo="/employer/settings" />
        </>
      }
    >
      {blocked ? <PausedBlock what="post jobs" /> : <Outlet />}
    </DashboardLayout>
  );
}
