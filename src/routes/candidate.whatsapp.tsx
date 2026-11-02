import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/candidate/whatsapp")({
  head: () => pageHead("WhatsApp alerts", "WhatsApp alerts coming soon"),
  component: () => <ComingSoon name="WhatsApp alerts" description="WhatsApp alerts coming soon" />,
});
