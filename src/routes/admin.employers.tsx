import { createFileRoute } from "@tanstack/react-router";
import { AdminUsers } from "@/components/admin/AdminUsers";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/employers")({
  head: () => pageHead("Admin · Employers", "Every hiring account on the platform."),
  component: () => <AdminUsers role="employer" />,
});
