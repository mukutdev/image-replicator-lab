import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Briefcase, Building2, MapPin } from "lucide-react";
import { MatchBadge, PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import {
  companyById,
  formatSalary,
  jobBySlug,
  jobTypeLabels,
  matchesForJob,
  workModeLabels,
} from "@/mocks";

export const Route = createFileRoute("/jobs/$slug")({
  loader: ({ params }) => {
    const job = jobBySlug(params.slug);
    if (!job) throw notFound();
    return { job };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Job unavailable — JobsAnytime" }, { name: "robots", content: "noindex" }] };
    }
    const { job } = loaderData;
    const title = `${job.title} in ${job.city}, ${job.state} — JobsAnytime`;
    return {
      meta: [
        { title },
        { name: "description", content: job.description },
        { property: "og:title", content: title },
        { property: "og:description", content: job.description },
      ],
    };
  },
  component: JobDetail,
});

function JobDetail() {
  const { job } = Route.useLoaderData();
  const company = companyById(job.company_id);
  const match = matchesForJob(job.id)[0];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <PageHeader
        eyebrow={job.category}
        title={job.title}
        description={job.description}
        action={
          <Button className="w-full bg-primary text-primary-foreground hover:bg-primary-hover sm:w-auto">
            Apply now
          </Button>
        }
      />

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        {company ? (
          <Link
            to="/companies/$slug"
            params={{ slug: company.slug }}
            className="flex items-center gap-1.5 hover:text-primary"
          >
            <Building2 className="size-4" aria-hidden />
            {company.name}
          </Link>
        ) : null}
        <span className="flex items-center gap-1.5">
          <MapPin className="size-4" aria-hidden />
          {job.city}, {job.state} · {workModeLabels[job.work_mode]}
        </span>
        <span className="flex items-center gap-1.5">
          <Briefcase className="size-4" aria-hidden />
          {jobTypeLabels[job.job_type]}
        </span>
        <span className="nums font-semibold text-ink">{formatSalary(job)}</span>
        {match ? <MatchBadge tier={match.tier} score={match.score} reasons={match.reasons} /> : null}
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <Section title="Responsibilities" items={job.responsibilities} />
        <Section title="Requirements" items={job.requirements} />
        <Section title="Benefits" items={job.benefits} />
      </div>

      <p className="mt-8 rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        Full application flow arrives in the next step.
      </p>
    </div>
  );
}

function Section({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="rounded-xl border border-border bg-surface p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="text-primary" aria-hidden>
              •
            </span>
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
