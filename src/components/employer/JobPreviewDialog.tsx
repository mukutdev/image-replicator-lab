import { employerName } from "@/lib/job-employer";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { RichDescription } from "@/components/jobsanytime/RichDescription";
import { getJobById } from "@/lib/db/jobs";
import { formatSalary } from "@/lib/public-jobs";
import { useSessionInfo } from "@/lib/auth";
import { UpgradeFeaturedAction } from "@/components/employer/UpgradeFeaturedButton";
import { canUpgradeToFeatured, type UpgradeCandidate } from "@/lib/featured-upgrade";

/** Actions under the preview: the Featured upgrade only when this job can be upgraded. */
export function JobPreviewActions({ job }: { job: UpgradeCandidate & { id: string } }) {
  if (!canUpgradeToFeatured(job)) return null;
  return <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
    <UpgradeFeaturedAction job={job} jobId={job.id} />
  </div>;
}

export function JobPreviewDialog({ jobId, onClose }: { jobId: string | null; onClose: () => void }) {
  const { data: session } = useSessionInfo();
  const q = useQuery({ queryKey: ["employer", "job", session?.userId, jobId], enabled: !!jobId && !!session, queryFn: () => { if (!jobId) return null; return getJobById(jobId); } });
  return <Dialog open={!!jobId} onOpenChange={(v) => !v && onClose()}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
    <DialogHeader><DialogTitle>Job preview</DialogTitle></DialogHeader>
    {q.isPending ? <Skeleton className="h-64" /> : q.isError ? <p role="alert">Couldn't load this preview.</p> : q.data ? <><article className="space-y-4">
      <p className="text-sm text-muted-foreground">{employerName(q.data)}</p><h2 className="text-xl">{q.data.title}</h2>
      <p className="text-sm text-muted-foreground">{q.data.city}, {q.data.state} · {formatSalary(q.data)}</p><RichDescription value={q.data.description} />
    </article><JobPreviewActions job={q.data} /></> : <p>This job is unavailable.</p>}
  </DialogContent></Dialog>;
}