import { UsersRound } from "lucide-react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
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
  { to: "/employer/matches", label: "AI candidate matches", icon: Sparkles },
  { to: "/employer/candidates", label: "Search candidates", icon: Search },
  { to: "/employer/messages", label: "Messages", icon: MessageSquare },
  { to: "/employer/recruit", label: "Recruit", icon: Megaphone },
  { to: "/employer/company", label: "Company profile", icon: Building2 },
  { to: "/employer/team", label: "Team", icon: UsersRound },
  { to: "/employer/billing", label: "Billing", icon: CreditCard },
];

export const Route = createFileRoute("/employer")({
  component: () => (
    <DashboardLayout
      title="Employer workspace"
      navItems={navItems}
      userName="Yosef Adler"
      userRole="Lakewood Home Furnishings"
      primaryAction={{ to: "/employer/jobs/new", label: "Post new job" }}
    >
      <Outlet />
    </DashboardLayout>
  ),
});
