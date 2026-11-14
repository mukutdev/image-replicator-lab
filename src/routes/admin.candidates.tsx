import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/app";
import { AdminUsers } from "@/components/admin/AdminUsers";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/candidates")({
  head: () => pageHead("Admin · Job seekers", "Every job seeker on the platform."),
  component: () => <PageContainer size="default"><AdminUsers role="candidate" /></PageContainer>,
});
