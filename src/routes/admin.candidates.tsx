import { createFileRoute } from "@tanstack/react-router";
import { AdminUsers } from "@/components/admin/AdminUsers";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/candidates")({
  head: () => pageHead("Admin · Candidates", "Every job seeker on the platform."),
  component: () => <AdminUsers role="candidate" />,
});
