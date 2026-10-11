import {
  Check, Link } from "@tanstack/react-router";
import { Bookmark, Briefcase, Clock, MapPin, Star } from "lucide-react";
import { useState } from "react";
import { CompanyLogo } from "./CompanyLogo";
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
  const [saved, setSaved] = useState(false);

  return (
    <article
      className={cn(
        "group relative flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 transition-all hover:border-primary/30 hover:shadow-card-hover sm:flex-row sm:items-center sm:gap-5",
        className,
      )}
    >
      <CompanyLogo id={job.company_id} size="md" />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {company ? (
            <Link
              to="/companies/$slug"
              params={{ slug: company.slug }}
              className="relative z-10 text-sm text-muted-foreground hover:text-primary"
            >
              {company.name}
            </Link>
          ) : null}
          {job.featured ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-featured/15 px-2 py-0.5 text-[11px] font-semibold text-ink">
              <Star className="size-3 fill-featured text-featured" aria-hidden />
              Featured
            </span>
          ) : null}
          {match ? <MatchBadge tier={match.tier} reasons={match.reasons} /> : null}
        </div>

        <h3 className="mt-1 text-base font-semibold text-ink sm:text-lg">
          <Link
            to="/jobs/$slug"
            params={{ slug: job.slug }}
            className="after:absolute after:inset-0 group-hover:text-primary"
          >
            {job.title}
          </Link>
        </h3>

        <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <dd className="flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden />
            {job.city}, {job.state} · {workModeLabels[job.work_mode]}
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
        {match?.reasons.length ? (
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
            {match.reasons.slice(0, 3).map((r) => (
              <li key={r} className="flex items-center gap-1.5 text-sm text-foreground">
                <Check className="size-4 shrink-0 text-match-strong-foreground" aria-hidden />{r}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-border pt-4 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
        <p className="nums text-base font-bold text-ink">{formatSalary(job)}</p>
        <button
          type="button"
          onClick={() => setSaved((v) => !v)}
          aria-label={saved ? "Remove from saved jobs" : "Save job"}
          aria-pressed={saved}
          className={cn(
            "relative z-10 flex size-9 items-center justify-center rounded-full border transition-colors",
            saved
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-muted-foreground hover:border-primary hover:text-primary",
          )}
        >
          <Bookmark className={cn("size-4", saved && "fill-current")} aria-hidden />
        </button>
      </div>
    </article>
  );
}
