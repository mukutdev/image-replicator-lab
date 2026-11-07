import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { seekerMatchesQuery } from "@/lib/matching";
import { CandidateJobCard } from "@/components/candidate/CandidateJobCard";
import { JobCardSkeleton } from "@/components/motion/Skeletons";
import { Button } from "@/components/ui/button";
import { friendlyError } from "@/lib/db/errors";
import { EmptyState } from "./EmptyState";

export function RecommendedJobs({ userId, limit = 4 }: { userId: string; limit?: number }) {
  const q = useQuery(seekerMatchesQuery(userId));
  if (q.isPending) return <div className="grid gap-3 md:grid-cols-2">{[0,1].map(i => <JobCardSkeleton key={i} />)}</div>;
  if (q.isError) return <div role="alert" className="text-sm text-destructive">{friendlyError(q.error)}<Button variant="outline" className="ml-2 min-h-11" onClick={() => void q.refetch()}>Try again</Button></div>;
  return q.data.length ? <div className="grid gap-3 md:grid-cols-2">{q.data.slice(0, Math.min(limit, 4)).map(job => <CandidateJobCard key={job.id} job={job} userId={userId} />)}</div> : <EmptyState icon={Sparkles} title="No recommendations yet" description="New jobs for you will appear here." action={<Button asChild><Link to="/jobs">Browse jobs</Link></Button>} />;
}
