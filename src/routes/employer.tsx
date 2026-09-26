import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Briefcase, CreditCard, LayoutDashboard, MessageSquare, Users } from "lucide-react";
import { DashboardLayout, type DashboardNavItem } from "@/components/layout/DashboardLayout";

const navItems: DashboardNavItem[] = [
  { to: "/employer", label: "Overview", icon: LayoutDashboard },
  { to: "/employer/jobs", label: "Jobs", icon: Briefcase },
  { to: "/employer/candidates", label: "Candidates", icon: Users },
  { to: "/employer/messages", label: "Messages", icon: MessageSquare },
  { to: "/employer/billing", label: "Billing", icon: CreditCard },
];

export const Route = createFileRoute("/employer")({
  component: () => (
    <DashboardLayout
      title="Employer workspace"
      navItems={navItems}
      userName="Dov Klein"
      userRole="Bergen Care Group"
    >
      <Outlet />
    </DashboardLayout>
  ),
});
