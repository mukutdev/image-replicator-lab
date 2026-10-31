import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { EMPLOYER_SOON } from "@/lib/employer-launch";
import { pageHead } from "@/lib/seo";

const feature = EMPLOYER_SOON["/employer/recruit"];
export const Route = createFileRoute("/employer/recruit")({
  validateSearch: (s: { job?: unknown }): { job?: string } => typeof s.job === "string" ? { job: s.job } : {},
  head: () => pageHead(feature.name, feature.description),
  component: () => <ComingSoon {...feature} />,
});
