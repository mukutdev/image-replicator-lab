import { createFileRoute } from "@tanstack/react-router";
import { JobCard, PageHeader } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";
import { jobById, savedJobs } from "@/mocks";

export const Route = createFileRoute("/candidate/saved")({
  head: () => pageHead("Saved jobs", "Jobs you've bookmarked to come back to."),
  component: SavedPage,
});

function SavedPage() {
  const open = savedJobs.filter((s) => !s.closed);
  const closed = savedJobs.filter((s) => s.closed);
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Saved jobs" description={`${open.length} open · ${closed.length} closed`} />
      <div className="space-y-3">
        {open.map((s) => {
          const job = jobById(s.job_id);
          return job ? <JobCard key={s.job_id} job={job} /> : null;
        })}
      </div>
      {closed.length ? (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">No longer accepting applications</p>
          {closed.map((s) => {
            const job = jobById(s.job_id);
            if (!job) return null;
            return (
              <div key={s.job_id} className="relative">
                <span className="absolute right-4 top-4 z-10 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">Closed</span>
                <JobCard job={job} className="pointer-events-none opacity-50 grayscale" />
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
