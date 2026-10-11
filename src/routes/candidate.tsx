import { Building } from "lucide-react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import {
  Bell,
  Bookmark,
  FileText,
  LayoutDashboard,
  MessageCircle,
  MessageSquare,
  ScrollText,
  Sparkles,
  User,
} from "lucide-react";
import { OnboardingModal } from "@/components/jobsanytime/OnboardingModal";
import { DashboardLayout, type DashboardNavItem } from "@/components/layout/DashboardLayout";

const navItems: DashboardNavItem[] = [
  { to: "/candidate", label: "Dashboard", icon: LayoutDashboard },
  { to: "/candidate/matches", label: "Your Matches", icon: Sparkles },
  { to: "/candidate/applications", label: "Applications", icon: FileText },
  { to: "/candidate/saved", label: "Saved jobs", icon: Bookmark },
  { to: "/candidate/resume", label: "Resume", icon: ScrollText },
  { to: "/candidate/alerts", label: "Job alerts", icon: Bell },
  { to: "/candidate/whatsapp", label: "WhatsApp alerts", icon: MessageCircle },
  { to: "/candidate/messages", label: "Messages", icon: MessageSquare },
  { to: "/candidate/contacts", label: "Companies that contacted me", icon: Building },
  { to: "/candidate/profile", label: "Profile", icon: User },
];

export const Route = createFileRoute("/candidate")({
  component: () => (
    <DashboardLayout title="Candidate workspace" navItems={navItems} userName="Mukut" userRole="Candidate">
      <Outlet />
      <OnboardingModal />
    </DashboardLayout>
  ),
});
