import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/reports")({
  head: () => pageHead("Admin · Reports", "User report moderation is coming soon."),
  component: () => <ComingSoon name="Admin · Reports" description="User report moderation is coming soon." />,
});
