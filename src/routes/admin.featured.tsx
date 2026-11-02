import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/featured")({
  head: () => pageHead("Admin · Featured jobs", "Featured performance reporting is coming soon. Live featured posts remain in Jobs."),
  component: () => <ComingSoon name="Admin · Featured jobs" description="Featured performance reporting is coming soon. Live featured posts remain in Jobs." />,
});
