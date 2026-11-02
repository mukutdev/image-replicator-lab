import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/alerts")({
  head: () => pageHead("Admin · Alerts & opt-ins", "Opt-in reporting is coming soon. WhatsApp alerts coming soon."),
  component: () => <ComingSoon name="Admin · Alerts & opt-ins" description="Opt-in reporting is coming soon. WhatsApp alerts coming soon." />,
});
