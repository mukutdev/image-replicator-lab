import { NameNotice } from "@/components/layout/NameNotice";
import { displayName } from "@/lib/display-name";
import { visibleNavigation } from "@/config/features";
import { Gift, Mic, Tags } from "lucide-react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Eye, Map, DollarSign, BarChart3, Bell, Flag, MessageSquareWarning, ShieldAlert, ScrollText, Briefcase, Building2, CreditCard, FileText, LayoutDashboard, Sparkles, Star, Users } from "lucide-react";
import { PausedNotice, useSignOut } from "@/components/layout/AccountChrome";
import { requireRole } from "@/lib/auth";
import { DashboardLayout, type DashboardNavItem } from "@/components/layout/DashboardLayout";
import { useQuery } from "@tanstack/react-query";
import { attentionQuery } from "@/lib/admin-rpc";

export const adminNavItems: DashboardNavItem[] = [
  { section: "Overview", to: "/admin", label: "Overview", icon: LayoutDashboard },
  { section: "People", to: "/admin/candidates", label: "Job seekers", icon: Users },
  { section: "People", to: "/admin/employers", label: "Employers", icon: Building2 },
  { section: "Jobs", to: "/admin/jobs", label: "Jobs", icon: Briefcase },
  { section: "Jobs", to: "/admin/applications", label: "Applications", icon: FileText },
  { to: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard },
  { to: "/admin/featured", label: "Featured jobs", icon: Star },
  { to: "/admin/alerts", label: "Job alerts", icon: Bell },
  { to: "/admin/prescreening", label: "Candidate screening", icon: Mic },
  { to: "/admin/ai-content", label: "AI content", icon: Sparkles },
  { to: "/admin/reports", label: "Reports", icon: Flag },
  { section: "Safety", to: "/admin/messages", label: "Messages", icon: MessageSquareWarning },
  { section: "Safety", to: "/admin/health", label: "System health", icon: ShieldAlert },
  { section: "Safety", to: "/admin/referrals", label: "Referrals", icon: Gift },
  { to: "/admin/sensitive", label: "Sensitive information", icon: ShieldAlert },
  { section: "Safety", to: "/admin/audit-log", label: "Audit log", icon: ScrollText },
  { section: "Settings", to: "/admin/pricing", label: "Pricing", icon: DollarSign },
  { section: "Settings", to: "/admin/markets", label: "Markets", icon: Map },
  { section: "Settings", to: "/admin/categories", label: "Categories", icon: Tags },
  { section: "Settings", to: "/admin/seo", label: "SEO", icon: Eye },
  { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
];

export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: ({ location, context }) => requireRole("admin", location.href, context.queryClient),
  component: AdminShell,
});

function AdminShell() {
  const { session } = Route.useRouteContext();
  const attention = useQuery(attentionQuery(session.userId));
  const { signOut, signingOut } = useSignOut();
  return (
    <DashboardLayout className="admin-workspace" userId={session.userId} title="Admin console" navItems={visibleNavigation(adminNavItems.map(item => item.to === "/admin" ? { ...item, badge: attention.data?.total ?? 0 } : item))} userName={displayName(session.fullName, "Admin")}
      userRole="Platform admin" settingsTo="/admin/settings" onSignOut={signOut} signingOut={signingOut} notice={<>{session.suspended ? <PausedNotice /> : null}<NameNotice name={session.fullName} settingsTo="/admin/settings" /></>}>
      <Outlet />
    </DashboardLayout>
  );
}
