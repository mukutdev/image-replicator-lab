import { NameNotice } from "@/components/layout/NameNotice";
import { displayName } from "@/lib/display-name";
import { visibleNavigation } from "@/config/features";
import { Building, Gift } from "lucide-react";
import { Search } from "lucide-react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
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

export const candidateNavItems: DashboardNavItem[] = [
  { to: "/candidate", label: "Home", icon: LayoutDashboard },
  { section: "Find work", to: "/candidate/matches", label: "Jobs for you", icon: Sparkles },
  { section: "Find work", to: "/candidate/saved", label: "Saved jobs", icon: Bookmark },
  { section: "Find work", to: "/candidate/applications", label: "Applications", icon: FileText },
  { section: "Find work", to: "/candidate/invites", label: "Invites", icon: MailOpen },
  { section: "My profile", to: "/candidate/profile", label: "Profile & resume", icon: User },
  { section: "My profile", to: "/candidate/resume", label: "Resume builder", icon: ScrollText },
  { section: "My profile", to: "/candidate/alerts", label: "Job alerts", icon: Bell },
  { section: "My profile", to: "/referrals", label: "Referrals", icon: Gift },
  { section: "Account", to: "/candidate/messages", label: "Messages", icon: MessageSquare },
  { section: "Account", to: "/candidate/settings", label: "Settings", icon: Settings },
];

export const Route = createFileRoute("/candidate")({
  ssr: false,
  beforeLoad: ({ location, context }) => requireRole("candidate", location.href, context.queryClient),
  component: CandidateShell,
});

function CandidateShell() {
  const { session } = Route.useRouteContext();
  const { signOut, signingOut } = useSignOut();
  const invites = useQuery(myInvitesQuery(session.userId));
  const newInvites = invites.data ? newInviteCount(invites.data) : undefined;
  const unread = useQuery(unreadMessagesQuery(session.userId));
  const items = visibleNavigation(candidateNavItems).map((n) => ({
    ...n,
    ...(n.to === "/candidate/invites" && newInvites ? { badge: newInvites } : {}),
    ...(n.to === "/candidate/messages" && unread.data ? { badge: unread.data } : {}),
  }));
  return (
    <DashboardLayout floating={<WhatsAppChatButton placement="workspace" />} className="candidate-workspace" userId={session.userId} workspaceLabel="Job seeker" navItems={items} userName={displayName(session.fullName)}
      userRole="Job seeker" settingsTo="/candidate/settings"
      mobileTabs={["/candidate", "/candidate/matches", "/candidate/applications", "/candidate/messages"]}
      quickActions={[
        { to: "/candidate/resume", label: "Upload or build a resume", icon: ScrollText },
        { to: "/jobs", label: "Browse all jobs", icon: Search },
      ]}
      onSignOut={signOut} signingOut={signingOut} notice={<>{session.suspended ? <PausedNotice /> : null}<NameNotice name={session.fullName} settingsTo="/candidate/settings" /></>}>
      <Outlet />
    </DashboardLayout>
  );
}
