import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { EMPLOYER_SOON } from "@/lib/employer-launch";
import { pageHead } from "@/lib/seo";

const feature = EMPLOYER_SOON["/employer/billing"];
export const Route = createFileRoute("/employer/billing")({
  head: () => pageHead(feature.name, feature.description),
  component: () => <ComingSoon {...feature} />,
});
