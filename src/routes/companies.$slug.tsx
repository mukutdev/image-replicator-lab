import { createFileRoute, notFound } from "@tanstack/react-router";
import { BadgeCheck, Globe, MapPin, Users } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { EmptyState, JobCard, PageHeader } from "@/components/jobsanytime";
import { companyBySlug, jobsByCompany } from "@/mocks";

export const Route = createFileRoute("/companies/$slug")({
  loader: ({ params }) => {
    const company = companyBySlug(params.slug);
    if (!company) throw notFound();
    return { company, jobs: jobsByCompany(company.id) };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [{ title: "Company unavailable — JobsAnytime" }, { name: "robots", content: "noindex" }],
      };
    }
    const { company } = loaderData;
    const title = `${company.name} careers — JobsAnytime`;
    return {
      meta: [
        { title },
        { name: "description", content: company.tagline },
        { property: "og:title", content: title },
        { property: "og:description", content: company.about },
      ],
    };
  },
  component: CompanyDetail,
});

function CompanyDetail() {
  const { company, jobs } = Route.useLoaderData();

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <PageHeader eyebrow={company.industry} title={company.name} description={company.about} />

        <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden />
            {company.location}
          </span>
          <span className="flex items-center gap-1.5">
            <Users className="size-4" aria-hidden />
            {company.size} employees
          </span>
          <span className="flex items-center gap-1.5">
            <Globe className="size-4" aria-hidden />
            {company.website}
          </span>
          {company.verified ? (
            <span className="flex items-center gap-1.5 text-primary">
              <BadgeCheck className="size-4" aria-hidden />
              Verified employer
            </span>
          ) : null}
        </div>

        <h2 className="mt-10 text-lg font-semibold">Open roles</h2>
        {jobs.length ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <EmptyState
            className="mt-4"
            title="No open roles right now"
            description="Check back soon — this employer posts new positions regularly."
          />
        )}
      </div>
    </PublicLayout>
  );
}
