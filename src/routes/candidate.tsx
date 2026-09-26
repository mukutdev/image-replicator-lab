import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FileText, LayoutDashboard, MessageSquare, Sparkles, User } from "lucide-react";
import { DashboardLayout, type DashboardNavItem } from "@/components/layout/DashboardLayout";

const navItems: DashboardNavItem[] = [
  { to: "/candidate", label: "Overview", icon: LayoutDashboard },
  { to: "/candidate/matches", label: "Matches", icon: Sparkles },
  { to: "/candidate/applications", label: "Applications", icon: FileText },
  { to: "/candidate/messages", label: "Messages", icon: MessageSquare },
  { to: "/candidate/profile", label: "Profile", icon: User },
];

export const Route = createFileRoute("/candidate")({
  component: () => (
    <DashboardLayout
      title="Candidate workspace"
      navItems={navItems}
      userName="Shira Feldman"
      userRole="Candidate"
    >
      <Outlet />
    </DashboardLayout>
  ),
});
