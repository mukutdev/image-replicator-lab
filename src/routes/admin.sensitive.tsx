import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/sensitive")({
  head: () => pageHead("Admin · Sensitive information", "Sensitive-information moderation is coming soon."),
  component: () => <ComingSoon name="Admin · Sensitive information" description="Sensitive-information moderation is coming soon." />,
});
