import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/candidate/messages")({
  head: () => pageHead("Messages", "Conversations with employers are coming soon."),
  component: () => <ComingSoon name="Messages" description="Conversations with employers are coming soon." />,
});
