import { useSuspenseQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { recommendedJobs, seekerDashboardQuery } from "@/lib/db/dashboards";
import { PublicJobCard } from "./PublicJobCard";
import { EmptyState } from "./EmptyState";

export function RecommendedJobs({ userId, limit }: { userId: string; limit?: number }) {
  const { data } = useSuspenseQuery(seekerDashboardQuery(userId));
  const jobs = useSuspenseQuery({ queryKey: ["candidate", "recommendations", userId, data.recommended_jobs], queryFn: () => recommendedJobs(data) });
  return jobs.data.length ? <div className="grid gap-3 md:grid-cols-2">{jobs.data.slice(0, limit).map((job) => <PublicJobCard key={job.id} job={job} />)}</div> : <EmptyState icon={Sparkles} title="No recommendations yet" description="New jobs for you will appear here." />;
}