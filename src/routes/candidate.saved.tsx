import { employerName, jobEmployer } from "@/lib/job-employer";
import { CandidateJobCard } from "@/components/candidate/CandidateJobCard";
import { PageContainer } from "@/components/app";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { seekerMatchesQuery } from "@/lib/matching";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Bookmark } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/jobsanytime";
import { PublicJobCard } from "@/components/jobsanytime/PublicJobCard";
import { Button } from "@/components/ui/button";
import { listMySavedJobs } from "@/lib/db/saved-jobs";
import { PAGE_SIZE } from "@/lib/db/types";
import { pageHead } from "@/lib/seo";
const savedQuery = (userId: string, page = 1) => ({ queryKey: ["candidate", "saved", userId, page], queryFn: () => listMySavedJobs(page) });
export const Route = createFileRoute("/candidate/saved")({
  head: () => pageHead("Saved", "Jobs you have saved to come back to."),
  loader: ({ context }) => context.queryClient.ensureQueryData(savedQuery(context.session.userId)),
  component: SavedPage,
});
function SavedPage() {
  const { session } = Route.useRouteContext();
  const [page, setPage] = useState(1);
  const { data } = useSuspenseQuery(savedQuery(session.userId, page));
  const matches = useQuery(seekerMatchesQuery(session.userId));
  return <PageContainer size="default"><PageHeader title="Saved" description={`${data.total} saved ${data.total === 1 ? "job" : "jobs"}`} />{data.rows.length ? <div data-tour="saved-list" className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">{data.rows.map((r) => r.job ? <CandidateJobCard key={r.job_id} userId={session.userId} closed={r.job.status !== "active"} job={{ ...r.job, company: employerName(r.job), logo_url: jobEmployer(r.job).logoUrl, saved: true, tier: matches.data?.find(m => m.id === r.job_id)?.tier ?? null, reasons: matches.data?.find(m => m.id === r.job_id)?.reasons ?? [] }} /> : null)}</div> : <EmptyState icon={Bookmark} title="No saved jobs yet" description="Your saved jobs will appear here." action={<Button asChild><Link to="/jobs">Browse jobs</Link></Button>} />}{data.total > PAGE_SIZE ? <div className="flex items-center justify-between"><Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button><span className="text-sm text-muted-foreground">Page {page}</span><Button variant="outline" disabled={page * PAGE_SIZE >= data.total} onClick={() => setPage(page + 1)}>Next</Button></div> : null}</PageContainer>;
}
