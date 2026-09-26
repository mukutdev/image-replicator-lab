import { Link } from "@tanstack/react-router";
import { Briefcase, Building2, Clock, MapPin, Star } from "lucide-react";
import { MatchBadge } from "./MatchBadge";
import { cn } from "@/lib/utils";
import {
  companyById,
  formatPostedAt,
  formatSalary,
  jobTypeLabels,
  workModeLabels,
  type Job,
  type JobMatch,
} from "@/mocks";

interface JobCardProps {
  job: Job;
  match?: JobMatch | undefined;
  className?: string | undefined;
}

export function JobCard({ job, match, className }: JobCardProps) {
  const company = companyById(job.company_id);

  return (
    <article
      className={cn(
        "rounded-xl border border-border bg-surface p-4 transition-shadow hover:shadow-card-hover sm:p-6",
        className,
      )}
    >
      <div className="flex flex-wrap items-start gap-2">
        {job.featured ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-featured/20 px-3 py-1 text-xs font-semibold text-ink">
            <Star className="size-3.5" aria-hidden />
            Featured
          </span>
        ) : null}
        {match ? <MatchBadge tier={match.tier} score={match.score} reasons={match.reasons} /> : null}
      </div>

      <h3 className="mt-2 text-lg font-semibold">
        <Link to="/jobs/$slug" params={{ slug: job.slug }} className="hover:text-primary">
          {job.title}
        </Link>
      </h3>

      {company ? (
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Building2 className="size-4" aria-hidden />
          <Link to="/companies/$slug" params={{ slug: company.slug }} className="hover:text-primary">
            {company.name}
          </Link>
        </p>
      ) : null}

      <p className="mt-3 line-clamp-2 text-sm">{job.description}</p>

      <dl className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <dd className="flex items-center gap-1.5">
          <MapPin className="size-4" aria-hidden />
          {job.city}, {job.state}
          <span className="text-border">·</span>
          {workModeLabels[job.work_mode]}
        </dd>
        <dd className="flex items-center gap-1.5">
          <Briefcase className="size-4" aria-hidden />
          {jobTypeLabels[job.job_type]}
        </dd>
        <dd className="flex items-center gap-1.5">
          <Clock className="size-4" aria-hidden />
          {formatPostedAt(job.posted_at)}
        </dd>
      </dl>

      <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
        <p className="nums text-base font-semibold text-ink">{formatSalary(job)}</p>
        <p className="nums text-xs text-muted-foreground">{job.applicant_count} applicants</p>
      </div>
    </article>
  );
}
