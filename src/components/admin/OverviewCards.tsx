import { useSessionInfo } from "@/lib/auth";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Database } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { attentionCounts, deleteDemoData, demoDataCounts, type DemoCounts } from "@/lib/db/admin";
import { ConfirmDialog } from "./AdminKit";

export function NeedsAttention() {
  const { data: session } = useSessionInfo();
  const q = useQuery({ queryKey: ["admin", "attention", session?.userId], queryFn: attentionCounts, refetchInterval: 60_000 });
  const items = [
    { label: "Jobs waiting for approval", value: q.data?.pendingJobs, to: "/admin/jobs" as const },
    { label: "New users today", value: q.data?.newUsersToday, to: "/admin/candidates" as const },
    { label: "Applications today", value: q.data?.applicationsToday, to: "/admin/applications" as const },
  ];
  return (
    <section className="rounded-xl border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><AlertTriangle className="size-4 text-featured" />Needs attention</h2>
        <Link to="/admin/audit-log" className="text-xs font-medium text-primary hover:text-primary-hover">Audit log</Link>
      </div>
      {q.error ? <p className="px-4 py-3 text-sm text-destructive">Couldn't load these numbers.</p> : null}
      <ul className="grid grid-cols-1 divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {items.map((i) => (
          <li key={i.label}>
            <Link to={i.to} className="block px-4 py-3 hover:bg-background">
              <p className="nums text-2xl font-semibold text-ink">{q.isLoading ? <span className="inline-block h-7 w-10 animate-pulse rounded bg-muted" /> : i.value ?? 0}</p>
              <p className="text-xs text-muted-foreground">{i.label}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SampleDataCard() {
  const { data: session } = useSessionInfo();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [removed, setRemoved] = useState<DemoCounts | null>(null);
  const q = useQuery({ queryKey: ["admin", "demo-counts", session?.userId], queryFn: demoDataCounts });
  const has = (q.data?.jobs ?? 0) + (q.data?.companies ?? 0) > 0;
  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><Database className="size-4 text-muted-foreground" />Sample data</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {q.isLoading ? "Counting…" : q.error ? "Couldn't load the counts." : <><span className="nums font-medium text-ink">{q.data?.jobs ?? 0}</span> sample jobs · <span className="nums font-medium text-ink">{q.data?.companies ?? 0}</span> sample companies</>}
          </p>
          {removed ? <p className="mt-1 text-sm text-ink">Removed {removed.jobs} jobs, {removed.companies} companies and {removed.accounts ?? 0} placeholder accounts.</p> : null}
        </div>
        <Button variant="destructive" size="sm" disabled={!has} onClick={() => setOpen(true)}>Delete all sample data</Button>
      </div>
      <ConfirmDialog
        open={open} onOpenChange={setOpen} destructive typeWord="DELETE"
        title="Delete all sample data?" description="This removes every sample job, sample company and their placeholder accounts. It can't be undone."
        confirmLabel="Delete sample data" loadingText="Deleting…"
        onConfirm={async () => {
          try {
            const r = await deleteDemoData();
            setRemoved(r);
            toast.success(`Removed ${r.jobs} jobs, ${r.companies} companies and ${r.accounts ?? 0} accounts.`);
            await qc.invalidateQueries();
          } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong."); throw e; }
        }}
      />
    </section>
  );
}
