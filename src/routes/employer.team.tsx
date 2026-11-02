import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/employer/team")({
  head: () => pageHead("Team", "Team invitations are coming soon."),
  component: () => <ComingSoon name="Team" description="Team invitations are coming soon." />,
});
