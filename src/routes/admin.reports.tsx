import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageContainer } from "@/components/app";
import { PageHeader } from "@/components/jobsanytime";
import { DataList, fmtDateTime, fmtDate } from "@/components/admin/AdminKit";
import { ListState, useAdminAction } from "@/components/admin/LiveAdmin";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { jobReportsQuery, reasonLabel, resolveJobReport, type JobReport, type ReportStatus } from "@/lib/job-reports";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/reports")({
  head: () => pageHead("Admin · Reports", "Jobs that visitors reported."),
  component: Page,
});

const TABS: { key: ReportStatus; label: string }[] = [{ key: "open", label: "Open" }, { key: "resolved", label: "Resolved" }, { key: "all", label: "All" }];

function Page() {
  const { session } = Route.useRouteContext();
  const [status, setStatus] = useState<ReportStatus>("open");
  const [closing, setClosing] = useState<JobReport | null>(null);
  const action = useAdminAction();
  const list = useQuery(jobReportsQuery(session.userId, status));
  const all = useQuery(jobReportsQuery(session.userId, "all"));
  const counts: Record<ReportStatus, number | undefined> = {
    open: all.data?.filter((r) => !r.resolved_at).length,
    resolved: all.data?.filter((r) => !!r.resolved_at).length,
    all: all.data?.length,
  };
  return (
    <PageContainer size="default" className="space-y-4">
      <PageHeader title="Reported jobs" description="Jobs that visitors reported, newest first. Dismiss keeps the job live; Close job takes it down. Either way, every open report on that job is cleared." />
      <div role="tablist" className="flex flex-wrap gap-2">
        {TABS.map((t) => <Button key={t.key} role="tab" aria-selected={t.key === status} variant={t.key === status ? "default" : "outline"} onClick={() => setStatus(t.key)}>{t.label} <span className="nums">{counts[t.key] ?? "…"}</span></Button>)}
      </div>
      <ListState loading={list.isLoading} error={list.error} retry={list.refetch} />
      {list.data && <DataList rows={list.data} rowKey={(r) => r.id} empty={status === "open" ? "No open reports. Nothing to review." : "No reports yet."} cols={[
        { label: "When", render: (r) => fmtDateTime(r.created_at) },
        { label: "Job", render: (r) => <div className="min-w-0"><p className="break-words font-medium text-ink">{r.job_slug && r.job_status === "active" ? <Link to="/jobs/$slug" params={{ slug: r.job_slug }} target="_blank" className="text-primary hover:underline">{r.job_title}</Link> : r.job_title}</p><p className="text-xs text-muted-foreground">{r.company_name || "—"}{r.job_status !== "active" ? " · not live" : ""}</p></div> },
        { label: "Reason", render: (r) => <span className="rounded bg-warning/15 px-2 py-1 text-xs text-ink">{reasonLabel(r.reason)}</span> },
        { label: "Details", render: (r) => r.details ? <span className="whitespace-pre-line break-words text-xs text-muted-foreground">{r.details}</span> : "—" },
        { label: "Reported by", className: "break-all", render: (r) => r.reporter_email || "Anonymous" },
        { label: "Status", render: (r) => r.resolved_at ? `${r.resolution === "job_closed" ? "Job closed" : "Dismissed"} ${fmtDate(r.resolved_at)}` : r.open_on_job > 1 ? `Open · ${r.open_on_job} reports on this job` : "Open" },
      ]} actions={(r) => !r.resolved_at ? <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={action.pending} onClick={() => void action.run(() => resolveJobReport(r.id, "dismiss"), "Report dismissed. The job stays live.").catch(() => {})}>Dismiss</Button>
        {r.job_status !== "closed" ? <Button variant="destructive" disabled={action.pending} onClick={() => setClosing(r)}>Close job</Button> : null}
      </div> : null} />}
      <AlertDialog open={!!closing} onOpenChange={(v) => { if (!v) setClosing(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Close this job?</AlertDialogTitle>
            <AlertDialogDescription>"{closing?.job_title}" will come off the site and stop taking applications. Its applicants and history stay. All open reports on it will be cleared.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const r = closing; setClosing(null); if (r) void action.run(() => resolveJobReport(r.id, "close_job"), "Job closed and reports cleared.").catch(() => {}); }}>Close job</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}
