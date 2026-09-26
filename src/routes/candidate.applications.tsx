import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, StatusPill } from "@/components/jobsanytime";
import { applications, companyById, formatPostedAt, jobById } from "@/mocks";

export const Route = createFileRoute("/candidate/applications")({
  head: () => ({
    meta: [
      { title: "My applications — JobsAnytime" },
      { name: "description", content: "Track the status of every role you have applied to." },
      { property: "og:title", content: "My applications — JobsAnytime" },
      { property: "og:description", content: "From submitted to offer, in one list." },
    ],
  }),
  component: CandidateApplications,
});

function CandidateApplications() {
  return (
    <div className="space-y-6">
      <PageHeader title="My applications" description="Status updates appear here as employers respond." />
      <ul className="space-y-3">
        {applications.map((app) => {
          const job = jobById(app.job_id);
          const company = job ? companyById(job.company_id) : undefined;
          return (
            <li
              key={app.id}
              className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-semibold text-ink">{job?.title}</p>
                <p className="text-sm text-muted-foreground">
                  {company?.name} · applied {formatPostedAt(app.applied_at)}
                </p>
              </div>
              <StatusPill status={app.status} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
