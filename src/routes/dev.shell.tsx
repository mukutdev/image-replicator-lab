import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer, PageHeader } from "@/components/app";
import { PageSkeleton } from "@/components/motion/Skeletons";
import { employerNavItems } from "./employer";

// TEMPORARY visual check page — delete after verification.
export const Route = createFileRoute("/dev/shell")({
  validateSearch: (s: Record<string, unknown>) => ({ p: typeof s["p"] === "string" ? s["p"] : "/employer" }),
  head: () => ({ meta: [{ title: "Shell check" }, { name: "robots", content: "noindex" }] }),
  ssr: false,
  component: () => {
    const { p } = Route.useSearch();
    const title = { "/employer": "Good morning, Dana", "/employer/jobs": "Your jobs", "/employer/applicants": "Applicants", "/employer/recruit": "Recruit" }[p] ?? "Page";
    return (
      <DashboardLayout workspaceLabel="Employer" navItems={employerNavItems} userName="Dana Levi" userRole="Acme Bakery" settingsTo="/employer/settings" primaryAction={{ to: "/employer/jobs/new", label: "Post a job", icon: Plus }} mobileTabs={["/employer", "/employer/jobs", "/employer/applicants", "/employer/messages"]}>
        <PageContainer size="wide"><PageHeader title={title} description="Placeholder content — sign-in not available here" /></PageContainer>
        <PageSkeleton path={p} />
      </DashboardLayout>
    );
  },
});
