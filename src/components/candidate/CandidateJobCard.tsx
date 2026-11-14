import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { SaveJobButton } from "@/components/jobsanytime/SaveJobButton";
import { MatchBadge } from "@/components/jobsanytime/MatchBadge";
import { FeaturedFlag, FEATURED_CARD_CLASS } from "@/components/jobsanytime/PublicJobCard";
import { appliedJobsQuery } from "@/lib/db/applications";
import { formatSalary, postedAgo } from "@/lib/public-jobs";
import { matchReasons } from "@/lib/candidate-workspace";
import { cn } from "@/lib/utils";
import type { SeekerJobMatch } from "@/lib/matching";

export function CandidateJobCard({ job, userId, closed = false }: { job: SeekerJobMatch; userId: string; closed?: boolean }) {
  const applied = useQuery(appliedJobsQuery(userId));
  const didApply = applied.data?.some(a => a.job_id === job.id);
  const featured = job.post_type === "featured";
  return <article className={cn("job-card-lift relative min-w-0 rounded-lg border border-border bg-surface p-4", featured && FEATURED_CARD_CLASS)}>
    {featured ? <FeaturedFlag /> : null}
    <div className="flex items-start justify-between gap-2"><h3 className="min-w-0 break-words font-semibold text-ink"><Link preload={false} to="/jobs/$slug" params={{ slug: job.slug }}>{job.title}</Link></h3></div>
    <p className="mt-2 break-words text-sm text-muted-foreground">{job.company}{[job.city, job.state].filter(Boolean).length ? ` · ${[job.city, job.state].filter(Boolean).join(", ")}` : ""}</p>
    <p className="nums mt-2 text-sm font-medium text-ink">{formatSalary(job) ?? "Salary not disclosed"}</p>
    {job.tier ? <div className="mt-3"><MatchBadge tier={job.tier} reasons={matchReasons(job.reasons)} /></div> : null}
    <div className="mt-2 flex flex-wrap gap-1.5">{matchReasons(job.reasons).map(r => <span key={r} className="rounded-md bg-muted px-2 py-1 text-xs text-foreground">{r}</span>)}</div>
    <p className="mt-3 text-xs text-muted-foreground">{closed ? "Job closed" : postedAgo(job.published_at ?? null)}</p>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><SaveJobButton jobId={job.id} title={job.title} initialSaved={job.saved} notify />{didApply ? <span className="text-sm font-semibold text-primary">Applied ✓</span> : null}<Button asChild variant="outline" className="min-h-11"><Link preload={false} to="/jobs/$slug" params={{ slug: job.slug }}>{closed || didApply ? "View job" : "View & apply"}</Link></Button></div>
  </article>;
}