import { createFileRoute } from "@tanstack/react-router";
import source from "@/content/privacy.md?raw";
import { LegalPage } from "@/components/jobsanytime/LegalPage";
import { seoPageQuery, seoPageHead, SEO_DEFAULTS } from "@/lib/seo-pages";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";

export const Route = createFileRoute("/privacy")({
  loader: ({ context }) => context.queryClient.ensureQueryData(seoPageQuery("privacy")),
  head: ({ loaderData }) => seoPageHead(loaderData, SEO_DEFAULTS["privacy"] ?? { title: "Privacy Policy — JobsAnytime", description: "How JobsAnytime handles personal information for job seekers and employers." }, "/privacy"),
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  component: PrivacyPage,
});

function PrivacyPage() {
  return <LegalPage source={source} fallbackTitle="Privacy Policy" />;
}
