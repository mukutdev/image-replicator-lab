import { useSuspenseQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { seekerDashboardQuery } from "@/lib/db/dashboards";
import { Link } from "@tanstack/react-router";
import { FeaturedBadge } from "./PublicJobCard";
import { MatchBadge } from "./MatchBadge";
import { postedAgo } from "@/lib/public-jobs";
import { EmptyState } from "./EmptyState";

export function RecommendedJobs({ userId, limit }: { userId: string; limit?: number }) {
  const { data } = useSuspenseQuery(seekerDashboardQuery(userId));
  return data.recommended_jobs.length ? <div className="grid gap-3 md:grid-cols-2">{data.recommended_jobs.slice(0, limit).map(job => <Link key={job.id} to="/jobs/$slug" params={{ slug: job.slug }} className="min-w-0 rounded-lg border border-border bg-surface p-4 hover:border-primary"><div className="flex items-start justify-between gap-2"><h3 className="font-semibold text-ink">{job.title}</h3>{job.post_type === "featured" ? <FeaturedBadge /> : null}</div><p className="mt-2 text-sm text-muted-foreground">{job.company} · {job.city}, {job.state}</p>{job.tier ? <div className="mt-2"><MatchBadge tier={job.tier} reasons={job.reasons} /></div> : null}{job.reasons[0] ? <p className="mt-2 text-xs text-muted-foreground">{job.reasons[0]}</p> : null}<p className="mt-2 text-xs text-muted-foreground">{postedAgo(job.published_at ?? null)}</p></Link>)}</div> : <EmptyState icon={Sparkles} title="No recommendations yet" description="New jobs for you will appear here." />;
}
