import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/candidate-access")({
  head: () => pageHead("Admin · Candidate access", "Candidate access history is coming soon."),
  component: () => <ComingSoon name="Admin · Candidate access" description="Candidate access history is coming soon." />,
});
