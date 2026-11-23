import { createFileRoute } from "@tanstack/react-router";
import source from "@/content/terms.md?raw";
import { LegalPage } from "@/components/jobsanytime/LegalPage";
import { seoPageQuery, seoPageHead, SEO_DEFAULTS } from "@/lib/seo-pages";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";

export const Route = createFileRoute("/terms")({
  loader: ({ context }) => context.queryClient.ensureQueryData(seoPageQuery("terms")),
  head: ({ loaderData }) => seoPageHead(loaderData, SEO_DEFAULTS["terms"] ?? { title: "Terms of Use — JobsAnytime", description: "The terms for using JobsAnytime to find jobs and hire across Jewish communities." }, "/terms"),
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  component: TermsPage,
});

function TermsPage() {
  return <LegalPage source={source} fallbackTitle="Terms of Use" />;
}
