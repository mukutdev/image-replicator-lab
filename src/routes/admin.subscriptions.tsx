import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/subscriptions")({
  head: () => pageHead("Admin · Subscriptions", "Subscription reporting is coming soon."),
  component: () => <ComingSoon name="Admin · Subscriptions" description="Subscription reporting is coming soon." />,
});
