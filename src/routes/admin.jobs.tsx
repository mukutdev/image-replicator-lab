import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { companyById, formatPostedAt, jobs } from "@/mocks";

export const Route = createFileRoute("/admin/jobs")({
  head: () => ({
    meta: [
      { title: "All jobs — JobsAnytime admin" },
      { name: "description", content: "Every job post on the platform, newest first." },
      { property: "og:title", content: "All jobs — JobsAnytime admin" },
      { property: "og:description", content: "Review and moderate job posts." },
    ],
  }),
  component: AdminJobs,
});

function AdminJobs() {
  return (
    <div className="space-y-6">
      <PageHeader title="All jobs" description={`${jobs.length} posts on the platform.`} />
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {jobs.map((job) => (
          <li key={job.id} className="flex items-center justify-between gap-4 p-4">
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{job.title}</p>
              <p className="truncate text-sm text-muted-foreground">
                {companyById(job.company_id)?.name} · {job.city}, {job.state}
              </p>
            </div>
            <p className="shrink-0 text-sm text-muted-foreground">{formatPostedAt(job.posted_at)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
