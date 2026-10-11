import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { BadgeCheck, Briefcase, Calendar, ChevronRight, Globe, MapPin, Users } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { CompanyLogo, EmptyState, JobCard } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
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
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: CompanyDetail,
});

function CompanyDetail() {
  const { company, jobs } = Route.useLoaderData();

  const facts = [
    { icon: Briefcase, label: "Industry", value: company.industry },
    { icon: Users, label: "Company size", value: `${company.size} employees` },
    { icon: MapPin, label: "Headquarters", value: company.location },
    { icon: Calendar, label: "Founded", value: String(company.founded_year) },
    { icon: Globe, label: "Website", value: company.website },
  ];

  return (
    <PublicLayout>
      <section className="relative overflow-hidden border-b border-border bg-hero">
        <div className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Link to="/jobs" className="hover:text-primary">
              Jobs
            </Link>
            <ChevronRight className="size-4" aria-hidden />
            <span className="font-medium text-ink">{company.name}</span>
          </nav>
          <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-5">
              <CompanyLogo id={company.id} size="xl" className="shadow-card-hover" />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-[2rem] font-bold leading-tight text-ink">{company.name}</h1>
                  {company.verified ? <BadgeCheck className="size-6 text-primary" aria-label="Verified employer" /> : null}
                </div>
                <p className="mt-1 text-muted-foreground">{company.tagline}</p>
              </div>
            </div>
            <Button asChild size="lg" className="bg-primary text-primary-foreground hover:bg-primary-hover">
              <a href="#open-jobs">
                <span className="nums">{`See ${jobs.length} open ${jobs.length === 1 ? "job" : "jobs"}`}</span>
              </a>
            </Button>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-10">
          <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
            <h2 className="text-xl font-semibold text-ink">About {company.name}</h2>
            <p className="mt-4 leading-relaxed text-foreground">{company.about}</p>
          </section>

          <section id="open-jobs" className="scroll-mt-24">
            <h2 className="text-xl font-semibold text-ink">
              Open jobs <span className="nums text-muted-foreground">({jobs.length})</span>
            </h2>
            {jobs.length ? (
              <div className="mt-4 space-y-3">
                {jobs.map((job) => (
                  <JobCard key={job.id} job={job} />
                ))}
              </div>
            ) : (
              <EmptyState
                className="mt-4"
                title="No open jobs right now"
                description="Check back soon — this employer posts new positions regularly."
              />
            )}
          </section>
        </div>

        <aside className="h-fit rounded-2xl border border-border bg-surface p-6 lg:sticky lg:top-24">
          <h2 className="font-semibold text-ink">Company facts</h2>
          <dl className="mt-4 space-y-4">
            {facts.map((f) => (
              <div key={f.label} className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background text-primary">
                  <f.icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{f.label}</dt>
                  <dd className="truncate text-sm font-medium text-ink">{f.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </PublicLayout>
  );
}
