import { ShellSkeleton } from "@/components/layout/ShellSkeleton";
import { PasswordNotice } from "@/components/layout/PasswordNotice";
import { NameNotice } from "@/components/layout/NameNotice";
import { displayName } from "@/lib/display-name";
import { UPCOMING_PATHS, visibleNavigation } from "@/config/features";
import { referralSettingsQuery } from "@/lib/referrals";
import { buildNav, otherWorkspaces } from "@/components/layout/nav-types";
import { Building, Gift } from "lucide-react";
import { Search } from "lucide-react";
import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Bookmark,
  FileText,
  LayoutDashboard,
  MailOpen,
  MessageCircle,
  MessageSquare,
  ScrollText,
  Settings,
  Sparkles,
  User,
} from "lucide-react";
import { OnboardingModal } from "@/components/jobsanytime/OnboardingModal";
import { PausedNotice, useSignOut } from "@/components/layout/AccountChrome";
import { requireRole } from "@/lib/auth";
import { WhatsAppChatButton } from "@/components/jobsanytime/WhatsAppChatButton";
import { DashboardLayout, type DashboardNavItem } from "@/components/layout/DashboardLayout";
import { myInvitesQuery, newInviteCount } from "@/lib/matching";
import { unreadMessagesQuery } from "@/lib/messaging";

const WHATSAPP_LIVE = !UPCOMING_PATHS.has("/candidate/whatsapp");

export const candidateNavItems: DashboardNavItem[] = [
  { to: "/candidate", label: "Home", icon: LayoutDashboard },
  { section: "Find work", to: "/candidate/matches", label: "Jobs for you", icon: Sparkles },
  { section: "Find work", to: "/candidate/saved", label: "Saved", icon: Bookmark },
  { section: "Find work", to: "/candidate/applications", label: "Applications", icon: FileText },
  { section: "Find work", to: "/candidate/invites", label: "Invites", icon: MailOpen },
  { section: "My profile", to: "/candidate/profile", label: "Profile", icon: User },
  { section: "My profile", to: "/candidate/resume", label: "Resume", icon: ScrollText },
  { section: "My profile", to: "/candidate/alerts", label: "Job alerts", icon: Bell },
  {
    section: "My profile",
    to: "/referrals",
    label: "Referrals",
    icon: Gift,
    visible: (c) => !!c.referralsEnabled,
  },
  {
    section: "My profile",
    to: "/candidate/whatsapp",
    label: "WhatsApp",
    icon: MessageCircle,
    visible: (c) => !!c.whatsappLive,
  },
  { to: "/candidate/messages", label: "Messages", icon: MessageSquare },
  { to: "/candidate/settings", label: "Settings", icon: Settings },
];

export const Route = createFileRoute("/candidate")({
  ssr: false,
  // Shell skeleton right away while sign-in context loads, never a blank page.
  pendingMs: 0,
  pendingComponent: ShellSkeleton,
  beforeLoad: ({ location, context }) =>
    requireRole("candidate", location.href, context.queryClient),
  component: CandidateShell,
});

function CandidateShell() {
  const { session } = Route.useRouteContext();
  const { signOut, signingOut } = useSignOut();
  const pathname = useLocation({ select: (l) => l.pathname });
  const invites = useQuery(myInvitesQuery(session.userId));
  const newInvites = invites.data ? newInviteCount(invites.data) : undefined;
  const unread = useQuery(unreadMessagesQuery(session.userId));
  const referrals = useQuery(referralSettingsQuery());
  const items = buildNav(
    visibleNavigation(candidateNavItems),
    {
      roles: session.roles,
      referralsEnabled: referrals.data?.enabled ?? false,
      whatsappLive: WHATSAPP_LIVE,
    },
    {
      "/candidate/invites": newInvites,
      "/candidate/messages": unread.data,
    },
  );
  return (
    <DashboardLayout
      floating={<WhatsAppChatButton placement="workspace" pathname={pathname} />}
      className="candidate-workspace"
      userId={session.userId}
      workspaceLabel="Job seeker"
      navItems={items}
      userName={displayName(session.fullName)}
      userRole="Job seeker"
      settingsTo="/candidate/settings"
      userEmail={session.email}
      profileLink={{ to: "/candidate/profile", label: "Profile" }}
      workspaces={otherWorkspaces(session.roles, "candidate")}
      mobileTabs={[
        "/candidate",
        "/candidate/matches",
        "/candidate/applications",
        "/candidate/messages",
      ]}
      quickActions={[
        { to: "/resume", label: "Upload or build a resume", icon: ScrollText },
        { to: "/jobs", label: "Browse all jobs", icon: Search },
      ]}
      onSignOut={signOut}
      signingOut={signingOut}
      notice={
        <>
          {session.suspended ? <PausedNotice /> : null}
          <NameNotice name={session.fullName} settingsTo="/candidate/settings" />
          <PasswordNotice settingsTo="/candidate/settings" />
        </>
      }
    >
      <Outlet />
    </DashboardLayout>
  );
}
