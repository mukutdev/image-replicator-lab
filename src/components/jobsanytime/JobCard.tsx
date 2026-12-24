import { Link } from "@tanstack/react-router";
import { Bookmark, Check, Star } from "lucide-react";
import { useState } from "react";
import { CompanyLogo } from "./CompanyLogo";
import { MatchBadge } from "./MatchBadge";
import { cn } from "@/lib/utils";
import { jobLocationName } from "@/lib/public-jobs";
import { ReferralBonusBadge } from "./ReferralBonus";
import {
  companyById,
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
  /** Small label shown under the card details, e.g. "Featured nationwide". */
  note?: string | undefined;
  /** Hide the save button (e.g. on the home page). */
  hideSave?: boolean | undefined;
}

/** Compact three-line job card. */
export function JobCard({ job, match, className, note, hideSave }: JobCardProps) {
  const company = companyById(job.company_id);
  const [saved, setSaved] = useState(false);
  const posted = shortPosted(job.posted_at);

  return (
    <article
      className={cn(
        "group relative flex min-w-0 gap-3 rounded-xl border border-border bg-surface p-3.5 transition-all hover:border-primary/30 hover:shadow-card-hover",
        className,
      )}
    >
      <CompanyLogo id={job.company_id} size="xs" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">
            <Link to="/jobs/$slug" params={{ slug: job.slug }} className="after:absolute after:inset-0 group-hover:text-primary">
              {job.title}
            </Link>
          </h3>
          {job.featured ? <Star className="size-4 shrink-0 fill-featured text-featured" aria-label="Featured" /> : null}
          {hideSave ? null : (
            <button
              type="button"
              onClick={() => setSaved((v) => !v)}
              aria-label={saved ? "Remove from saved jobs" : "Save job"}
              aria-pressed={saved}
              className={cn(
                "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border transition-colors",
                saved ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-primary hover:text-primary",
              )}
            >
              <Bookmark className={cn("size-3.5", saved && "fill-current")} aria-hidden />
            </button>
          )}
        </div>
        <p className="truncate text-sm text-muted-foreground">
          {company ? (
            <Link to="/companies/$slug" params={{ slug: company.slug }} className="relative z-10 hover:text-primary">{company.name}</Link>
          ) : null}
          {" · "}{jobLocationName({ city: job.city, state: job.state })}
        </p>
        <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <p className="min-w-0 truncate">
            {jobTypeLabels[job.job_type]} · {workModeLabels[job.work_mode]} · <span className="nums font-semibold text-ink">{formatSalary(job)}</span>
          </p>
          <span className="shrink-0">{posted}</span>
        </div>
        {match ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <MatchBadge tier={match.tier} reasons={match.reasons} />
            {match.reasons.slice(0, 3).map((r) => (
              <span key={r} className="flex items-center gap-1 text-xs text-foreground">
                <Check className="size-3.5 shrink-0 text-match-strong-foreground" aria-hidden />{r}
              </span>
            ))}
          </div>
        ) : null}
        {note ? <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-primary">{note}</p> : null}
        <ReferralBonusBadge bonus={(job as Job & { referral_bonus?: number | null }).referral_bonus} />
      </div>
    </article>
  );
}

function shortPosted(iso: string) {
  const d = Math.max(0, Math.round((new Date("2026-09-26").getTime() - new Date(iso).getTime()) / 86400000));
  if (d === 0) return "Posted today";
  return d < 7 ? `Posted ${d}d ago` : `Posted ${Math.round(d / 7)}w ago`;
}
