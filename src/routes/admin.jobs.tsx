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
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { ExternalLink } from "lucide-react";

export const Route = createFileRoute("/admin/jobs")({
  head: () => pageHead("Admin · Jobs", "Every job post across Jewish communities nationwide."),
  validateSearch: (s: Record<string, unknown>): { status?: string; job?: string } => ({ ...(typeof s["status"] === "string" ? { status: s["status"] === "pending" ? "pending_approval" : s["status"] } : {}), ...(typeof s["job"] === "string" ? { job: s["job"] } : {}) }),
  component: Page,
});

type Job = Awaited<ReturnType<typeof searchJobsForAdmin>>["rows"][number];
type Act = { kind: "approve" | "reject" | "close" | "delete"; job: Job } | null;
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

// Admins see the real status (employers see expired/rejected as "Closed").
const ADMIN_JOB_STATUS_LABEL: Record<JobStatus, string> = { ...JOB_STATUS_LABEL, closed: "Closed", expired: "Expired", rejected: "Rejected" };

function StatusBadge({ s }: { s: JobStatus }) {
  const v = s === "active" ? "success" : s === "pending_approval" ? "warning" : s === "rejected" ? "danger" : "neutral";
  return <Badge variant={v}>{ADMIN_JOB_STATUS_LABEL[s]}</Badge>;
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
  const [open, setOpen] = useState<Job | null>(null);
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
  const statusOpts = (Object.keys(ADMIN_JOB_STATUS_LABEL) as JobStatus[]).map((s) => [s, ADMIN_JOB_STATUS_LABEL[s]] as [string, string]);

  return (
    <PageContainer size="default" className="space-y-6">
      <PageHeader title="Jobs" description={`${all.data ? all.data.total : "…"} total · Click a row to see details and act without leaving the list.`} />

      <section data-tour="admin-queue" className="space-y-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">Waiting for approval <span className="nums rounded-full bg-featured/20 px-2 text-xs">{queue.data ? queue.data.total : <span className="inline-block h-3 w-5 animate-pulse rounded bg-muted" />}</span></h2>
        <DataList
          rows={queue.data?.rows ?? []} rowKey={(j) => j.id} onOpen={setOpen} loading={queue.isLoading} error={queue.error} empty="Nothing waiting for approval."
          cols={[
            { label: "Job", render: (j) => <JobCell j={j} /> },
            { label: "Post", render: (j) => <span data-tour="admin-job-post" className="inline-flex"><PostBadge job={j} /></span> },
            { label: "Submitted", className: "nums", render: (j) => fmtDate(j.created_at) },
          ]}
          actions={(j) => (
            <>
              <Button data-tour="admin-approve" size="sm" className="h-7" loading={approving === j.id} loadingText="Approving…" onClick={() => setAct({ kind: "approve", job: j })}>Approve</Button>
              <Button data-tour="admin-reject" size="sm" variant="outline" className="h-7" onClick={() => setAct({ kind: "reject", job: j })}>Reject</Button>
              <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => setAct({ kind: "close", job: j })}>Close permanently</Button>
            </>
          )}
        />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-ink">All jobs</h2>
        <div data-tour="admin-job-filters" className="flex flex-col gap-2 sm:flex-row">
          <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search job title" />
          <FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={statusOpts} />
          <FilterSelect label="Type" value={sample} onChange={(v) => { setSample(v); setPage(1); }} options={[["real", "Real jobs"], ["sample", "Sample jobs"]]} />
        </div>
        <DataList
          rows={all.data?.rows ?? []} rowKey={(j) => j.id} onOpen={setOpen} loading={all.isLoading} error={all.error} empty="No jobs match."
          cols={[
            { label: "Job", render: (j) => <JobCell j={j} /> },
            { label: "Status", render: (j) => <StatusBadge s={j.status} /> },
            { label: "Apps", className: "nums", render: (j) => appCount(j) },
            { label: "Posted", className: "nums", render: (j) => fmtDate(j.created_at) },
            { label: "Expires", className: "nums", render: (j) => fmtDate(j.expires_at) },
          ]}
          actions={(j) => (
            <>
              {j.status === "pending_approval" && <Button size="sm" loading={approving === j.id} disabled={approving !== null} onClick={() => setAct({ kind: "approve", job: j })}>Approve</Button>}
              {!["closed", "expired"].includes(j.status) ? <Button size="sm" variant="outline" className="h-7" onClick={() => setAct({ kind: "close", job: j })}>Close</Button> : null}
              <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => setAct({ kind: "delete", job: j })}>Delete</Button>
            </>
          )}
        />
        <Pager page={page} total={all.data?.total ?? 0} onPage={setPage} />
      </section>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="flex w-full flex-col sm:max-w-md">
          {open ? <>
            <SheetHeader><SheetTitle className="break-words pr-6">{open.title}</SheetTitle><SheetDescription>{open.company?.name ?? "—"} · {open.city}, {open.state}</SheetDescription></SheetHeader>
            <div className="mt-5 flex-1 space-y-4 overflow-y-auto text-sm">
              <div className="flex flex-wrap gap-1.5"><StatusBadge s={open.status} /><PostBadge job={open} />{open.ai_written ? <Badge variant="brand">AI-written</Badge> : null}<SampleTag isDemo={open.is_demo} /></div>
              <dl className="grid grid-cols-2 gap-3">
                <div><dt className="text-xs text-muted-foreground">Submitted</dt><dd className="nums text-ink">{fmtDate(open.created_at)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Expires</dt><dd className="nums text-ink">{fmtDate(open.expires_at)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Applications</dt><dd className="nums text-ink">{appCount(open)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Paid</dt><dd className="nums text-ink">{open.paid_at ? fmtDate(open.paid_at) : "Not paid"}</dd></div>
              </dl>
              {open.rejection_reason ? <div className="rounded-lg border border-border bg-muted p-3"><p className="text-xs font-semibold text-muted-foreground">Last rejection reason</p><p className="mt-1 whitespace-pre-line text-ink">{open.rejection_reason}</p></div> : null}
              <Button asChild variant="outline" className="w-full"><Link to="/jobs/$slug" params={{ slug: open.slug }} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" aria-hidden />{open.status === "active" ? "Open job page" : "Preview job page"}</Link></Button>
            </div>
            <SheetFooter className="mt-4 flex-row flex-wrap gap-2 border-t border-border pt-4 sm:justify-start">
              {open.status === "pending_approval" ? <>
                <Button className="min-h-11 flex-1" loading={approving === open.id} loadingText="Approving…" onClick={async () => { await approve(open); setOpen(null); }}>Approve</Button>
                <Button variant="outline" className="min-h-11 flex-1" onClick={() => setAct({ kind: "reject", job: open })}>Reject</Button>
              </> : null}
              {!["closed", "expired"].includes(open.status) ? <Button variant="ghost" className="min-h-11 text-destructive" onClick={() => setAct({ kind: "close", job: open })}>Close permanently</Button> : null}
              <Button variant="ghost" className="min-h-11 text-destructive" onClick={() => setAct({ kind: "delete", job: open })}>Delete</Button>
            </SheetFooter>
          </> : null}
        </SheetContent>
      </Sheet>
      {/* Aron #54: Approve asks first, like Reject, so a stray click never puts a job live. */}
      <ConfirmDialog
        open={act?.kind === "approve"} onOpenChange={(o) => !o && setAct(null)}
        title={`Approve “${act?.job.title}”?`} description={act && !act.job.paid_at && !["free", "trial", "plan"].includes(act.job.post_type) ? "It goes live on the site now. Note: this paid post has no card payment recorded." : "It goes live on the site now."}
        confirmLabel="Approve" loadingText="Approving…"
        onConfirm={async () => { if (!act) return; await approve(act.job); setAct(null); setOpen(null); }}
      />
      <ConfirmDialog
        open={act?.kind === "reject"} onOpenChange={(o) => !o && setAct(null)}
        title={`Reject “${act?.job.title}”?`} description="The employer sees this reason and can edit and resubmit."
        reason="Reason for the employer" reasonRequired reasonOptions={REJECTION_REASONS} confirmLabel="Reject" loadingText="Rejecting…" destructive
        onConfirm={async (r) => { if (!act) return; try { await rejectJob(act.job.id, r); toast.success("Job rejected. The employer can see your reason."); await refresh(); setOpen(null); } catch (e) { err(e); throw e; } }}
      />
      <ConfirmDialog
        open={act?.kind === "close"} onOpenChange={(o) => !o && setAct(null)}
        title={`Close “${act?.job.title}” permanently?`} description="This removes the listing from the site. Applicants keep their application history."
        reason="Reason (optional)" confirmLabel="Close permanently" loadingText="Closing…" destructive
        onConfirm={async (r) => { if (!act) return; try { await closeJob(act.job.id, r); toast.success("Job closed."); await refresh(); setOpen(null); } catch (e) { err(e); throw e; } }}
      />
      <ConfirmDialog
        open={act?.kind === "delete"} onOpenChange={(o) => !o && setAct(null)}
        title="Delete this job? This can't be undone." description={act && appCount(act.job) > 0 ? "This job has applications. Closing it is usually better." : "Applicants will no longer see it."}
        confirmLabel="Delete" loadingText="Deleting…" destructive
        onConfirm={async () => { if (!act) return; try { await deleteJobAsAdmin(act.job.id); toast.success("Job deleted."); await refresh(); setOpen(null); } catch (e) { err(e); throw e; } }}
      />
    </PageContainer>
  );
}
