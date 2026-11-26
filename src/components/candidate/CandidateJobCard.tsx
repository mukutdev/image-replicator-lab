import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SaveJobButton } from "@/components/jobsanytime/SaveJobButton";
import { MatchBadge } from "@/components/jobsanytime/MatchBadge";
import { DbCompanyLogo, FeaturedFlag } from "@/components/jobsanytime/PublicJobCard";
import { appliedJobsQuery } from "@/lib/db/applications";
import { ARRANGEMENT_LABEL, EMPLOYMENT_LABEL, formatSalary, postedAgo } from "@/lib/public-jobs";
import { matchReasons } from "@/lib/candidate-workspace";
import type { SeekerJobMatch } from "@/lib/matching";
import { jobLocationName } from "@/lib/public-jobs";
import { seekerJobStatusLabel } from "@/lib/job-status";

type CardJob = Pick<SeekerJobMatch, "id" | "title" | "slug" | "company"> & Partial<SeekerJobMatch> & { logo_url?: string | null };

/** The one job card used across the job seeker area: Home, Jobs for you, Saved, Invites. */
export function CandidateJobCard({ job, userId, closed = false, applied: appliedOverride, children, menu, sentAt }: { job: CardJob; userId: string; closed?: boolean; applied?: boolean; children?: ReactNode; menu?: ReactNode; sentAt?: string }) {
  const applied = useQuery(appliedJobsQuery(userId));
  const didApply = appliedOverride || applied.data?.some(a => a.job_id === job.id);
  const featured = job.post_type === "featured";
  const place = jobLocationName(job);
  const availability = seekerJobStatusLabel(job.status) ?? (closed ? "Job closed" : null);
  const unavailable = availability !== null;
  const type = [job.employment_type ? (EMPLOYMENT_LABEL as Record<string, string>)[job.employment_type] : null, job.work_arrangement ? (ARRANGEMENT_LABEL as Record<string, string>)[job.work_arrangement] : null].filter(Boolean).join(" · ");
  const salary = job.hide_salary ? null : formatSalary({ salary_min: job.salary_min ?? null, salary_max: job.salary_max ?? null, salary_period: job.salary_period ?? null, hide_salary: false } as Parameters<typeof formatSalary>[0]);
  const reasons = matchReasons(job.reasons ?? []);
  return <article className="job-card-lift relative flex min-w-0 flex-col rounded-xl border border-border bg-surface p-4">
    {featured ? <FeaturedFlag className="mb-2 self-start" /> : null}
    <div className="flex items-start gap-3">
      <DbCompanyLogo name={job.company || "Employer"} url={job.logo_url} />
      <div className="min-w-0 flex-1">
        <h3 className="break-words font-semibold leading-snug text-ink"><Link preload={false} to="/jobs/$slug" params={{ slug: job.slug }} className="hover:text-primary">{job.title}</Link></h3>
        <p className="break-words text-sm text-muted-foreground">{job.company || "Employer"}</p>
      </div>
      {!unavailable ? <SaveJobButton jobId={job.id} title={job.title} initialSaved={job.saved ?? false} notify /> : null}
      {menu}
    </div>
    {place || type ? <p className="mt-3 break-words text-sm text-muted-foreground">{[place, type].filter(Boolean).join(" · ")}</p> : null}
    {salary ? <p className="nums mt-1 text-sm font-medium text-ink">{salary}</p> : null}
    {job.tier ? <div className="mt-3 flex flex-wrap items-center gap-1.5"><MatchBadge tier={job.tier} reasons={reasons} />{reasons.map(r => <span key={r} className="rounded-md bg-muted px-2 py-1 text-xs text-foreground">{r}</span>)}</div> : null}
    {children}
    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
      <p className="text-sm text-muted-foreground">{availability ?? sentAt ?? postedAgo(job.published_at ?? null)}</p>
      {didApply ? <Button asChild variant="outline" className="min-h-11"><Link to="/candidate/applications"><Check className="size-4" aria-hidden />Applied</Link></Button>
        : unavailable ? <Button asChild variant="outline" className="min-h-11"><Link preload={false} to="/jobs/$slug" params={{ slug: job.slug }}>View</Link></Button>
        : <Button asChild className="min-h-11"><Link preload={false} to="/jobs/$slug" params={{ slug: job.slug }}>Apply</Link></Button>}
    </div>
  </article>;
}
