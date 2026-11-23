import { createFileRoute } from "@tanstack/react-router";
import { EmployerPoints } from "@/components/home/EmployerPoints";
import { GUEST_POST_PATH, startHiring } from "@/lib/hiring-path";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { seoPageQuery, seoPageHead, SEO_DEFAULTS } from "@/lib/seo-pages";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";

export const Route = createFileRoute("/employers")({
  loader: ({ context }) => context.queryClient.ensureQueryData(seoPageQuery("employers")),
  head: ({ loaderData }) => seoPageHead(loaderData, SEO_DEFAULTS["employers"] ?? { title: "For employers", description: "Hire across Jewish communities." }, "/employers"),
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  component: EmployersPage,
});

function EmployersPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <PageHeader
          eyebrow="For employers"
          title="Hire across Jewish communities"
          description="Serving Jewish communities across America, and growing. Your team spends time on the right conversations."
          action={
            <Button asChild className="bg-primary text-primary-foreground hover:bg-primary-hover">
              <a href={GUEST_POST_PATH} onClick={(e) => { e.preventDefault(); startHiring(); }}>Post your job free</a>
            </Button>
          }
        />

        <EmployerPoints className="mt-8 max-w-3xl rounded-2xl border border-border bg-surface p-5 sm:p-6" />

        <div className="mt-10 rounded-xl border border-border bg-surface p-6 text-center">
          <h2 className="text-xl font-bold text-ink">Ready to hire?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Create your job post in a few minutes.</p>
          <Button asChild size="lg" className="mt-4">
            <a href={GUEST_POST_PATH} onClick={(e) => { e.preventDefault(); startHiring(); }}>Post your job free</a>
          </Button>
        </div>
      </div>
    </PublicLayout>
  );
}
