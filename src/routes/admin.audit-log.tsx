import { useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/jobsanytime";
import { DataList, FilterSelect, fmtDateTime, Pager } from "@/components/admin/AdminKit";
import { listAuditLogWithActors } from "@/lib/db/admin";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/audit-log")({
  head: () => pageHead("Admin · Audit log", "Read-only record of every admin action."),
  component: Page,
});

const ACTIONS: [string, string][] = [["job.", "Jobs"], ["user.", "Users"], ["demo_data.", "Sample data"]];
const LABEL: Record<string, string> = {
  "job.approved": "Approved job", "job.rejected": "Rejected job", "job.closed_by_admin": "Closed job",
  "user.suspended": "Suspended user", "user.unsuspended": "Unsuspended user", "demo_data.deleted": "Deleted sample data",
};
function detailText(d: unknown) {
  if (!d || typeof d !== "object") return "";
  return Object.entries(d as Record<string, unknown>).filter(([, v]) => v !== null && v !== "").map(([k, v]) => `${k}: ${String(v)}`).join(" · ");
}

function Page() {
  const { session } = Route.useRouteContext();
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const list = useQuery({ queryKey: ["admin", "audit", session.userId, action, page], queryFn: () => listAuditLogWithActors({ action, page }) });
  return (
    <PageContainer size="default" className="space-y-4">
      <PageHeader title="Audit log" description="Read-only. Every admin action, newest first." />
      <FilterSelect label="Action" value={action} onChange={(v) => { setAction(v); setPage(1); }} options={ACTIONS} />
      <DataList
        rows={list.data?.rows ?? []} rowKey={(r) => r.id} loading={list.isLoading} error={list.error} empty="No admin actions recorded yet."
        cols={[
          { label: "When", className: "nums whitespace-nowrap", render: (r) => fmtDateTime(r.created_at) },
          { label: "Who", render: (r) => r.actor },
          { label: "Action", render: (r) => <span className="font-medium text-ink">{LABEL[r.action] ?? humanAction(r.action)}</span> },
          { label: "Target", render: (r) => <span className="text-xs text-muted-foreground break-all">{humanAction(r.target_type ?? "")}{r.target_id ? ` · ${r.target_id.slice(0, 8)}` : ""}</span> },
          { label: "Details", render: (r) => <span className="text-xs text-muted-foreground">{detailText(r.details) || "—"}</span> },
        ]}
      />
      <Pager page={page} total={list.data?.total ?? 0} onPage={setPage} />
    </PageContainer>
  );
}

/** Aron #60: codes the label list doesn't know yet still read as words ("job.plan_post" → "Job: plan post"). */
function humanAction(code: string) {
  if (!code) return "";
  const [head, ...rest] = code.split(".");
  const word = (w: string) => w.replace(/_/g, " ");
  const first = word(head ?? "");
  const cap = first.charAt(0).toUpperCase() + first.slice(1);
  return rest.length ? `${cap}: ${word(rest.join(" "))}` : cap;
}
