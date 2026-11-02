import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/messages")({
  head: () => pageHead("Admin · Message moderation", "Message moderation is coming soon."),
  component: () => <ComingSoon name="Admin · Message moderation" description="Message moderation is coming soon." />,
});
