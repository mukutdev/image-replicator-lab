import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Search, Sparkles } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { JobCard, PageHeader, StatTile } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { jobs, jobMatches } from "@/mocks";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JobsAnytime — AI hiring for the NY/NJ tristate area" },
      {
        name: "description",
        content:
          "JobsAnytime matches candidates and employers across Brooklyn, Lakewood, Monsey, Monroe, Passaic, Manhattan and Williamsburg.",
      },
      { property: "og:title", content: "JobsAnytime — AI hiring for the NY/NJ tristate area" },
      {
        property: "og:description",
        content: "Find your next role or your next hire across New York and New Jersey.",
      },
    ],
  }),
  component: Home,
});

function Home() {
  const featured = jobs.filter((j) => j.featured).slice(0, 3);

  return (
    <PublicLayout>
      <section className="bg-ink px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ink-foreground/10 px-3 py-1 text-xs font-semibold text-ink-foreground">
            <Sparkles className="size-3.5" aria-hidden />
            AI matching for NY & NJ
          </span>
          <h1 className="mt-4 text-2xl font-bold text-ink-foreground sm:text-[2.5rem] sm:leading-tight">
            Hiring and job hunting, anytime
          </h1>
          <p className="mt-4 text-base text-ink-foreground/75">
            Every job comes with a match tier and the reasons behind it, so candidates and employers
            both know where they stand.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button
              asChild
              size="lg"
              className="bg-primary text-primary-foreground hover:bg-primary-hover"
            >
              <Link to="/jobs">
                <Search className="size-5" aria-hidden />
                Find jobs
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-ink-foreground/25 bg-transparent text-ink-foreground hover:bg-ink-foreground/10 hover:text-ink-foreground"
            >
              <Link to="/employers">
                For employers
                <ArrowRight className="size-5" aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatTile label="Open roles" value={jobs.length} hint="Across NY and NJ" />
          <StatTile label="Matches generated" value={jobMatches.length} hint="This week" />
          <StatTile label="Tristate cities" value={7} hint="Brooklyn to Lakewood" />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-4 sm:px-6">
        <PageHeader
          eyebrow="Featured"
          title="Roles hiring right now"
          description="A sample of what employers are posting this week."
          action={
            <Button asChild variant="outline">
              <Link to="/jobs">See all jobs</Link>
            </Button>
          }
        />
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {featured.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
