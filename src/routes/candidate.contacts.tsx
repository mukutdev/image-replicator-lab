import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/candidate/contacts")({
  head: () => pageHead("Companies that contacted me", "Company contact history is coming soon."),
  component: () => <ComingSoon name="Companies that contacted me" description="Company contact history is coming soon." />,
});
