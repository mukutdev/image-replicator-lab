import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/employer/prescreening/$jobId")({
  head: () => pageHead("Prescreening", "Written questions and interview reviews are coming soon."),
  component: () => <ComingSoon name="Prescreening" description="Written questions and interview reviews are coming soon." />,
});
