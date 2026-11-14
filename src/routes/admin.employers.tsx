import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/app";
import { AdminUsers } from "@/components/admin/AdminUsers";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/employers")({
  head: () => pageHead("Admin · Employers", "Every hiring account on the platform."),
  component: () => <PageContainer size="default"><AdminUsers role="employer" /></PageContainer>,
});
