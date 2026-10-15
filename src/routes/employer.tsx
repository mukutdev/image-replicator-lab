import { Contact, UsersRound } from "lucide-react";
import { useAccount } from "@/lib/employer-account";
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
  { to: "/employer/clients", label: "Clients", icon: Contact },
  { to: "/employer/team", label: "Team", icon: UsersRound },
  { to: "/employer/billing", label: "Billing", icon: CreditCard },
];

export const Route = createFileRoute("/employer")({
  component: EmployerShell,
});

function EmployerShell() {
  const { type } = useAccount();
  const items = type === "agency" ? navItems : navItems.filter((n) => n.to !== "/employer/clients");
  return (
    <DashboardLayout
      title="Employer workspace"
      navItems={items}
      userName="Yosef Adler"
      userRole="Lakewood Home Furnishings"
      primaryAction={{ to: "/employer/jobs/new", label: "Post new job" }}
    >
      <Outlet />
    </DashboardLayout>
  );
}
