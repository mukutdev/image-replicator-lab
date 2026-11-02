import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/ai-content")({
  head: () => pageHead("Admin · AI content", "AI content moderation is coming soon."),
  component: () => <ComingSoon name="Admin · AI content" description="AI content moderation is coming soon." />,
});
