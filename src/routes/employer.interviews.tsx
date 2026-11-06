import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/employer/interviews")({
  head: () => pageHead("Interview link", "Open interview questions for your JobsAnytime job post."),
  validateSearch: (s: Record<string, unknown>): { job?: string } => typeof s["job"] === "string" ? { job: s["job"] } : {},
  beforeLoad: ({ search }) => {
    if (search.job) throw redirect({ to: "/employer/prescreening/$jobId", params: { jobId: search.job }, replace: true });
    throw redirect({ to: "/employer/jobs", replace: true });
  },
});