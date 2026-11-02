import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/analytics")({
  head: () => pageHead("Admin · Analytics", "Detailed reports are coming soon. Current activity is available in Overview."),
  component: () => <ComingSoon name="Admin · Analytics" description="Detailed reports are coming soon. Current activity is available in Overview." />,
});
