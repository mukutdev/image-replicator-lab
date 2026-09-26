import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { FilterPanel, JobCard, PageHeader } from "@/components/jobsanytime";
import { jobs, matchesForJob } from "@/mocks";

export const Route = createFileRoute("/jobs/")({
  head: () => ({
    meta: [
      { title: "Browse jobs in New York & New Jersey — JobsAnytime" },
      {
        name: "description",
        content:
          "Browse 20 open roles in Brooklyn, Lakewood, Monsey, Monroe, Passaic, Manhattan and Williamsburg.",
      },
      { property: "og:title", content: "Browse jobs in New York & New Jersey" },
      { property: "og:description", content: "Filter tristate roles by category, location and job type." },
    ],
  }),
  component: JobsPage,
});

function JobsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <PageHeader
        title="Find your next role"
        description={`${jobs.length} open positions across the NY/NJ tristate area.`}
      />
      <div className="mt-6 grid gap-6 lg:grid-cols-[260px_1fr]">
        <FilterPanel className="h-fit" />
        <div className="grid gap-4 md:grid-cols-2">
          {jobs.map((job) => (
            <JobCard key={job.id} job={job} match={matchesForJob(job.id)[0]} />
          ))}
        </div>
      </div>
    </div>
  );
}
