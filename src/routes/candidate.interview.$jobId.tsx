import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/candidate/interview/$jobId")({
  head: () => pageHead("Short interview", "Interviews are coming soon."),
  component: () => <ComingSoon name="Short interview" description="Interviews are coming soon." />,
});
