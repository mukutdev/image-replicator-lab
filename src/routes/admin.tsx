import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Briefcase, Building2, LayoutDashboard, Users } from "lucide-react";
import { DashboardLayout, type DashboardNavItem } from "@/components/layout/DashboardLayout";

const navItems: DashboardNavItem[] = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard },
  { to: "/admin/jobs", label: "Jobs", icon: Briefcase },
  { to: "/admin/companies", label: "Companies", icon: Building2 },
  { to: "/admin/users", label: "Users", icon: Users },
];

export const Route = createFileRoute("/admin")({
  component: () => (
    <DashboardLayout
      title="Admin console"
      navItems={navItems}
      userName="Avi Stern"
      userRole="Platform admin"
    >
      <Outlet />
    </DashboardLayout>
  ),
});
