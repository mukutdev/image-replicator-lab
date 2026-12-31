import { ShellSkeleton } from "@/components/layout/ShellSkeleton";
import { NameNotice } from "@/components/layout/NameNotice";
import { displayName } from "@/lib/display-name";
import { visibleNavigation } from "@/config/features";
import { Gift, ListOrdered, Mic, Tags, TicketPercent, ToggleRight, UserCog, BookOpen, AtSign, MessagesSquare } from "lucide-react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Eye, Map, DollarSign, BarChart3, Bell, Flag, MessageSquareWarning, ShieldAlert, ScrollText, Briefcase, Building2, CreditCard, ReceiptText, FileText, LayoutDashboard, Settings, Sparkles, Star, Users } from "lucide-react";
import { PausedNotice, useSignOut } from "@/components/layout/AccountChrome";
import { requireRole } from "@/lib/auth";
import { DashboardLayout, type DashboardNavItem } from "@/components/layout/DashboardLayout";
import { useQuery } from "@tanstack/react-query";
import { attentionQuery } from "@/lib/admin-rpc";
import { adminAgencyQuery } from "@/lib/package-access";
import { otherWorkspaces } from "@/components/layout/nav-types";

export const adminNavItems: DashboardNavItem[] = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard },
  { section: "Review", to: "/admin/jobs", label: "Jobs", icon: Briefcase },
  { section: "Review", to: "/admin/reports", label: "Reports", icon: Flag },
  { section: "Review", to: "/admin/messages", label: "Flagged messages", icon: MessageSquareWarning },
  { section: "Review", to: "/admin/sensitive", label: "Sensitive information", icon: ShieldAlert },
  { section: "Review", to: "/admin/ai-content", label: "AI content", icon: Sparkles },
  { section: "Review", to: "/admin/agency-verification", label: "Agency verification", icon: Building2 },
  { section: "Review", to: "/admin/whatsapp-queue", label: "WhatsApp queue", icon: ListOrdered },
  { section: "People", to: "/admin/candidates", label: "Job seekers", icon: Users },
  { section: "People", to: "/admin/employers", label: "Employers", icon: Building2 },
  { section: "People", to: "/admin/applications", label: "Applications", icon: FileText },
  { section: "People", to: "/admin/accounts", label: "Accounts & roles", icon: UserCog },
  { section: "Money", to: "/admin/payments", label: "Payments", icon: ReceiptText },
  { section: "Money", to: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard },
  { section: "Money", to: "/admin/pricing", label: "Pricing", icon: DollarSign },
  { section: "Money", to: "/admin/featured", label: "Featured jobs", icon: Star },
  { section: "Money", to: "/admin/promo-codes", label: "Promo codes", icon: TicketPercent },
  { section: "Money", to: "/admin/referrals", label: "Referrals", icon: Gift },
  { section: "Content", to: "/admin/categories", label: "Categories", icon: Tags },
  { section: "Content", to: "/admin/markets", label: "Locations & markets", icon: Map },
  { section: "Content", to: "/admin/seo", label: "SEO", icon: Eye },
  { section: "Content", to: "/admin/alerts", label: "Job alerts", icon: Bell },
  { section: "Content", to: "/admin/help-articles", label: "Help articles", icon: BookOpen },
  { section: "Content", to: "/admin/assistant", label: "Chat answers", icon: MessagesSquare },
  { section: "Content", to: "/admin/employer-names", label: "Employer names", icon: AtSign },
  { section: "Content", to: "/admin/prescreening", label: "Candidate screening", icon: Mic },
  { section: "System", to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { section: "System", to: "/admin/health", label: "System health", icon: ShieldAlert },
  { section: "System", to: "/admin/audit-log", label: "Audit log", icon: ScrollText },
  { section: "System", to: "/admin/feature-switches", label: "Feature switches", icon: ToggleRight },
  { section: "System", to: "/admin/settings", label: "Settings", icon: Settings },
];

export const Route = createFileRoute("/admin")({
  ssr: false,
  // Shell skeleton right away while sign-in context loads, never a blank page.
  pendingMs: 0,
  pendingComponent: ShellSkeleton,
  beforeLoad: ({ location, context }) => requireRole("admin", location.href, context.queryClient),
  component: AdminShell,
});

function AdminShell() {
  const { session } = Route.useRouteContext();
  const attention = useQuery(attentionQuery(session.userId));
  const agencies = useQuery(adminAgencyQuery(session.userId));
  const { signOut, signingOut } = useSignOut();
  return (
    <DashboardLayout className="admin-workspace" userId={session.userId} workspaceLabel="Admin" navItems={visibleNavigation(adminNavItems.map(item => item.to === "/admin" ? { ...item, badge: attention.data?.total ?? 0, attention: true } : item.to === "/admin/agency-verification" ? { ...item, badge: agencies.data?.length ?? 0 } : item))} userName={displayName(session.fullName, "Admin")}
      userRole="Platform admin" settingsTo="/admin/settings" userEmail={session.email} workspaces={otherWorkspaces(session.roles, "admin")}
      mobileTabs={["/admin", "/admin/jobs", "/admin/candidates", "/admin/applications"]}
      onSignOut={signOut} signingOut={signingOut} notice={<>{session.suspended ? <PausedNotice /> : null}<NameNotice name={session.fullName} settingsTo="/admin/settings" /></>}>
      <Outlet />
    </DashboardLayout>
  );
}
