import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { PageHeader } from "@/components/jobsanytime";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuditLog } from "@/lib/audit-log";
import { pageHead } from "@/lib/seo";
import { adminNames } from "@/mocks";

export const Route = createFileRoute("/admin/audit-log")({
  head: () => pageHead("Admin · Audit log", "A read-only record of every admin action."),
  component: AuditLogPage,
});

function AuditLogPage() {
  const log = useAuditLog();
  const [admin, setAdmin] = useState("all");
  const [action, setAction] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const actions = useMemo(() => Array.from(new Set(log.map((e) => e.action))).sort(), [log]);
  const rows = log.filter((e) => {
    const day = e.at.slice(0, 10);
    return (admin === "all" || e.admin === admin) && (action === "all" || e.action === action) && (!from || day >= from) && (!to || day <= to);
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Audit log" description="Every admin action, newest first. Entries can't be edited or deleted." />
      <div className="rounded-xl border border-border bg-surface">
        <div className="flex flex-wrap items-end gap-2 border-b border-border p-3">
          <Select value={admin} onValueChange={setAdmin}>
            <SelectTrigger className="h-9 w-[170px] text-sm" aria-label="Admin"><SelectValue>{admin === "all" ? "Admin: All" : admin}</SelectValue></SelectTrigger>
            <SelectContent><SelectItem value="all">All</SelectItem>{adminNames.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={action} onValueChange={setAction}>
            <SelectTrigger className="h-9 w-[170px] text-sm" aria-label="Action type"><SelectValue>{action === "all" ? "Action: All" : action}</SelectValue></SelectTrigger>
            <SelectContent><SelectItem value="all">All</SelectItem>{actions.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
          </Select>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">From<Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-[150px] text-sm" /></label>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">To<Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-[150px] text-sm" /></label>
          <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground"><Lock className="size-3.5" />Read-only</span>
        </div>
        <div className="overflow-x-auto">
          <table className="stack-table w-full min-w-[760px] text-left text-sm">
            <thead className="bg-background text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr><th className="px-3 py-2">Date / time</th><th className="px-3 py-2">Admin</th><th className="px-3 py-2">Action</th><th className="px-3 py-2">Target</th><th className="px-3 py-2">Reason</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((e) => (
                <tr key={e.id}>
                  <td className="stack-primary nums whitespace-nowrap px-3 py-2 font-mono text-xs text-muted-foreground">{e.at}</td>
                  <td className="px-3 py-2 text-ink">{e.admin}</td>
                  <td className="px-3 py-2"><span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-ink">{e.action}</span></td>
                  <td className="px-3 py-2"><p className="text-ink">{e.target}</p><p className="text-xs text-muted-foreground">{e.target_type}</p></td>
                  <td className="px-3 py-2 text-muted-foreground">{e.reason || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length ? <p className="p-6 text-center text-sm text-muted-foreground">No actions match these filters.</p> : null}
        </div>
        <p className="nums border-t border-border px-3 py-2 text-xs text-muted-foreground">{rows.length} of {log.length} entries</p>
      </div>
    </div>
  );
}
