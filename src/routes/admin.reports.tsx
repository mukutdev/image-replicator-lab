import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, MoreHorizontal, ShieldBan, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { AdminStatus } from "@/components/jobsanytime/AdminTable";
import { ReasonDialog, type ReasonRequest } from "@/components/jobsanytime/ReasonDialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { logAction } from "@/lib/audit-log";
import { pageHead } from "@/lib/seo";
import { userReports, type ReportStatus, type UserReport } from "@/mocks";

export const Route = createFileRoute("/admin/reports")({
  head: () => pageHead("Admin · Reports", "Reports from users about other users, jobs and messages."),
  component: ReportsPage,
});

const tabs: (ReportStatus | "all")[] = ["open", "all"];

function ReportsPage() {
  const [rows, setRows] = useState(userReports);
  const [tab, setTab] = useState<ReportStatus | "all">("open");
  const [req, setReq] = useState<ReasonRequest | null>(null);
  const set = (r: UserReport, status: ReportStatus) => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, status } : x)));
  const list = rows.filter((r) => tab === "all" || r.status === tab);

  const act = (r: UserReport, kind: "Dismiss" | "Warn" | "Suspend" | "Remove") => {
    const status: Record<typeof kind, ReportStatus> = { Dismiss: "dismissed", Warn: "warned", Suspend: "suspended", Remove: "removed" };
    setReq({
      title: `${kind}: ${r.target}`,
      description: kind === "Warn" ? "A warning is sent to them." : kind === "Remove" ? "The reported item is taken down." : kind === "Suspend" ? "The account can't be used while suspended." : "The report is closed with no action.",
      confirmLabel: kind, withDuration: kind === "Suspend", destructive: kind === "Suspend" || kind === "Remove",
      onConfirm: (reason, d) => { set(r, status[kind]); logAction(kind, "Report", r.target, d ? `${reason} · ${d}` : reason); toast.success(`Report ${status[kind]}`); },
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Reports" description="What users have reported about other users, jobs and messages." />
      <div role="tablist" className="flex gap-1 border-b border-border">
        {tabs.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("-mb-px border-b-2 px-4 py-2 text-sm font-medium capitalize", tab === t ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-ink")}>
            {t} <span className="nums ml-1 rounded-full bg-muted px-2 text-xs text-muted-foreground">{t === "all" ? rows.length : rows.filter((r) => r.status === t).length}</span>
          </button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="stack-table w-full min-w-[820px] text-left text-sm">
          <thead className="bg-background text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-3 py-2">Reported by</th><th className="px-3 py-2">What</th><th className="px-3 py-2">Reason</th><th className="px-3 py-2">Date</th><th className="px-3 py-2">Status</th><th className="px-3 py-2 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {list.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="stack-primary px-3 py-2.5 font-medium text-ink">{r.reporter}</td>
                <td className="px-3 py-2.5"><p className="text-ink">{r.target}</p><p className="text-xs text-muted-foreground">{r.target_type}</p></td>
                <td className="stack-primary max-w-xs px-3 py-2.5"><p className="font-medium text-ink">{r.reason}</p><p className="text-xs text-muted-foreground">{r.details}</p></td>
                <td className="nums whitespace-nowrap px-3 py-2.5 text-muted-foreground">{r.date}</td>
                <td className="px-3 py-2.5"><AdminStatus s={r.status === "open" ? "pending" : r.status} /></td>
                <td className="px-3 py-2 text-right">
                  {r.status === "open" ? (
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" variant="outline" className="h-7" onClick={() => act(r, "Dismiss")}><X className="size-3.5" />Dismiss</Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="size-7" aria-label={`More actions for ${r.target}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => act(r, "Warn")}><AlertTriangle className="size-4" />Warn</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => act(r, "Suspend")}><ShieldBan className="size-4" />Suspend</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => act(r, "Remove")}><Trash2 className="size-4" />Remove</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  ) : <span className="text-xs text-muted-foreground">Closed</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length ? <p className="p-6 text-center text-sm text-muted-foreground">No open reports.</p> : null}
      </div>
      <ReasonDialog request={req} onClose={() => setReq(null)} />
    </div>
  );
}
