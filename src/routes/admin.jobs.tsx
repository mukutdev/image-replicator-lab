import { useEffect, useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { SampleTag } from "@/components/jobsanytime/SampleTag";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, DataList, FilterSelect, fmtDate, Pager, SearchBox } from "@/components/admin/AdminKit";
import { approveJob, closeJob, deleteJobAsAdmin, rejectJob, searchJobsForAdmin } from "@/lib/db/admin";
import type { JobStatus } from "@/lib/db/types";
import { JOB_STATUS_LABEL } from "@/lib/employer-jobs";
import { PostBadge } from "@/components/admin/PostBadge";
import { pageHead } from "@/lib/seo";
import { REJECTION_REASONS } from "@/lib/job-review";

export const Route = createFileRoute("/admin/jobs")({
  head: () => pageHead("Admin · Jobs", "Every job post across Jewish communities nationwide."),
  validateSearch: (s: Record<string, unknown>): { status?: string; job?: string } => ({ ...(typeof s["status"] === "string" ? { status: s["status"] === "pending" ? "pending_approval" : s["status"] } : {}), ...(typeof s["job"] === "string" ? { job: s["job"] } : {}) }),
  component: Page,
});

type Job = Awaited<ReturnType<typeof searchJobsForAdmin>>["rows"][number];
type Act = { kind: "reject" | "close" | "delete"; job: Job } | null;
const err = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong.");
const appCount = (j: Job) => (j.applications as unknown as { count: number }[] | null)?.[0]?.count ?? 0;

function JobCell({ j }: { j: Job }) {
  return (
    <div>
      <p className="font-medium text-ink">
        {j.status === "active" ? <Link to="/jobs/$slug" params={{ slug: j.slug }} className="hover:text-primary">{j.title}</Link> : j.title}
        <SampleTag isDemo={j.is_demo} className="ml-1.5 align-middle" />
        {j.ai_written && <span className="ml-1.5 inline-block rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 align-middle text-xs font-medium text-primary">AI-written</span>}
      </p>
      <p className="text-xs text-muted-foreground">{j.company?.name ?? "—"} · {j.city}, {j.state}</p>
    </div>
  );
}

function Page() {
  const { session } = Route.useRouteContext();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const initial = Route.useSearch();
  const [status, setStatus] = useState(initial.status ?? "");
  useEffect(() => { setStatus(initial.status ?? ""); setPage(1); }, [initial.status, initial.job]);
  const [sample, setSample] = useState("");
  const [page, setPage] = useState(1);
  const [act, setAct] = useState<Act>(null);
  const [approving, setApproving] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin"] });

  const queue = useQuery({ queryKey: ["admin", "jobs", "queue", session.userId], queryFn: () => searchJobsForAdmin({ status: "pending_approval" }) });
  const all = useQuery({
    queryKey: ["admin", "jobs", "list", session.userId, q, status, sample, page, initial.job],
    queryFn: () => searchJobsForAdmin({ q, status: status as JobStatus | "", sample: sample as "" | "sample" | "real", page, ...(initial.job ? { jobId: initial.job } : {}) }),
  });

  const approve = async (j: Job) => {
    setApproving(j.id);
    try { await approveJob(j.id); toast.success(`“${j.title}” is now live.`); await refresh(); } catch (e) { err(e); } finally { setApproving(null); }
  };
  const statusOpts = (Object.keys(JOB_STATUS_LABEL) as JobStatus[]).map((s) => [s, JOB_STATUS_LABEL[s]] as [string, string]);

  return (
    <PageContainer size="default" className="space-y-6">
      <PageHeader title="Jobs" description={`${all.data ? all.data.total : "…"} total · Every job post across Jewish communities nationwide.`} />

      <section className="space-y-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">Waiting for approval <span className="nums rounded-full bg-featured/20 px-2 text-xs">{queue.data ? queue.data.total : <span className="inline-block h-3 w-5 animate-pulse rounded bg-muted" />}</span></h2>
        <DataList
          rows={queue.data?.rows ?? []} rowKey={(j) => j.id} loading={queue.isLoading} error={queue.error} empty="Nothing waiting for approval."
          cols={[
            { label: "Job", render: (j) => <JobCell j={j} /> },
            { label: "Post", render: (j) => <PostBadge job={j} /> },
            { label: "Submitted", className: "nums", render: (j) => fmtDate(j.created_at) },
          ]}
          actions={(j) => (
            <>
              <Button size="sm" className="h-7" loading={approving === j.id} loadingText="Approving…" onClick={() => approve(j)}>Approve</Button>
              <Button size="sm" variant="outline" className="h-7" onClick={() => setAct({ kind: "reject", job: j })}>Reject</Button>
              <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => setAct({ kind: "close", job: j })}>Close permanently</Button>
            </>
          )}
        />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-ink">All jobs</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search job title" />
          <FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={statusOpts} />
          <FilterSelect label="Type" value={sample} onChange={(v) => { setSample(v); setPage(1); }} options={[["real", "Real jobs"], ["sample", "Sample jobs"]]} />
        </div>
        <DataList
          rows={all.data?.rows ?? []} rowKey={(j) => j.id} loading={all.isLoading} error={all.error} empty="No jobs match."
          cols={[
            { label: "Job", render: (j) => <JobCell j={j} /> },
            { label: "Status", render: (j) => <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-ink">{JOB_STATUS_LABEL[j.status]}</span> },
            { label: "Apps", className: "nums", render: (j) => appCount(j) },
            { label: "Posted", className: "nums", render: (j) => fmtDate(j.created_at) },
            { label: "Expires", className: "nums", render: (j) => fmtDate(j.expires_at) },
          ]}
          actions={(j) => (
            <>
              {j.status === "pending_approval" && <Button size="sm" loading={approving === j.id} disabled={approving !== null} onClick={() => approve(j)}>Approve</Button>}
              {!["closed", "expired"].includes(j.status) ? <Button size="sm" variant="outline" className="h-7" onClick={() => setAct({ kind: "close", job: j })}>Close</Button> : null}
              <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => setAct({ kind: "delete", job: j })}>Delete</Button>
            </>
          )}
        />
        <Pager page={page} total={all.data?.total ?? 0} onPage={setPage} />
      </section>

      <ConfirmDialog
        open={act?.kind === "reject"} onOpenChange={(o) => !o && setAct(null)}
        title={`Reject “${act?.job.title}”?`} description="The employer sees this reason and can edit and resubmit."
        reason="Reason for the employer" reasonRequired reasonOptions={REJECTION_REASONS} confirmLabel="Reject" loadingText="Rejecting…" destructive
        onConfirm={async (r) => { if (!act) return; try { await rejectJob(act.job.id, r); toast.success("Job rejected. The employer can see your reason."); await refresh(); } catch (e) { err(e); throw e; } }}
      />
      <ConfirmDialog
        open={act?.kind === "close"} onOpenChange={(o) => !o && setAct(null)}
        title={`Close “${act?.job.title}” permanently?`} description="This removes the listing from the site. Applicants keep their application history."
        reason="Reason (optional)" confirmLabel="Close permanently" loadingText="Closing…" destructive
        onConfirm={async (r) => { if (!act) return; try { await closeJob(act.job.id, r); toast.success("Job closed."); await refresh(); } catch (e) { err(e); throw e; } }}
      />
      <ConfirmDialog
        open={act?.kind === "delete"} onOpenChange={(o) => !o && setAct(null)}
        title="Delete this job? This can't be undone." description={act && appCount(act.job) > 0 ? "This job has applications. Closing it is usually better." : "Applicants will no longer see it."}
        confirmLabel="Delete" loadingText="Deleting…" destructive
        onConfirm={async () => { if (!act) return; try { await deleteJobAsAdmin(act.job.id); toast.success("Job deleted."); await refresh(); } catch (e) { err(e); throw e; } }}
      />
    </PageContainer>
  );
}
