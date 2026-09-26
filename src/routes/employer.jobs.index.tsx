import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { formatPostedAt, formatSalary, jobs } from "@/mocks";

export const Route = createFileRoute("/employer/jobs/")({
  head: () => ({
    meta: [
      { title: "My job posts — JobsAnytime" },
      { name: "description", content: "Manage the roles you have posted and see match activity." },
      { property: "og:title", content: "My job posts — JobsAnytime" },
      { property: "og:description", content: "Every role you posted, in one list." },
    ],
  }),
  component: EmployerJobs,
});

function EmployerJobs() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Job posts"
        description="Roles currently live on JobsAnytime."
        action={
          <Button asChild className="bg-primary text-primary-foreground hover:bg-primary-hover">
            <Link to="/employer/jobs/new">Post a Job</Link>
          </Button>
        }
      />
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {jobs.slice(0, 8).map((job) => (
          <li key={job.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-ink">{job.title}</p>
              <p className="text-sm text-muted-foreground">
                {job.city}, {job.state} · posted {formatPostedAt(job.posted_at)}
              </p>
            </div>
            <p className="nums text-sm font-semibold text-ink">{formatSalary(job)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
