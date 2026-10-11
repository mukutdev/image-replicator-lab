import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Briefcase, CheckCircle2, EyeOff, FileText, MessageSquare, ShieldAlert, ShieldBan, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { AdminStatus } from "@/components/jobsanytime/AdminTable";
import { ReasonDialog, type ReasonRequest } from "@/components/jobsanytime/ReasonDialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { logAction } from "@/lib/audit-log";
import { pageHead } from "@/lib/seo";
import { sensitiveItems, type SensitiveItem } from "@/mocks";

export const Route = createFileRoute("/admin/sensitive")({
  head: () => pageHead("Admin · Sensitive information", "Items automatically flagged for possible SSNs, bank or card numbers, passwords and IDs."),
  component: SensitivePage,
});

const sourceIcon = { Message: MessageSquare, "Job post": Briefcase, Resume: FileText } as const;

/** Wrap masked runs (*** with digits) so they stand out. */
function Masked({ text }: { text: string }) {
  const parts = text.split(/([*][*\d\-\s/]*\d*)/g);
  return <>{parts.map((p, i) => (p.startsWith("*") ? <mark key={i} className="rounded bg-destructive/10 px-1 font-mono text-destructive">{p.trim()}</mark> : <span key={i}>{p}</span>))}</>;
}

function SensitivePage() {
  const [items, setItems] = useState(sensitiveItems);
  const [showAll, setShowAll] = useState(false);
  const [req, setReq] = useState<ReasonRequest | null>(null);
  const set = (it: SensitiveItem, status: SensitiveItem["status"]) => setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, status } : x)));
  const list = items.filter((i) => showAll || i.status === "pending");
  const label = (it: SensitiveItem) => `${it.source} · ${it.user}`;

  return (
    <div className="space-y-4">
      <PageHeader title="Sensitive information" description="Automatically flagged because they appear to contain a Social Security number, bank or card number, password or ID number." />
      <div className="flex items-center gap-2 text-sm">
        <Button size="sm" variant={showAll ? "ghost" : "outline"} onClick={() => setShowAll(false)}>Needs review <span className="nums ml-1">{items.filter((i) => i.status === "pending").length}</span></Button>
        <Button size="sm" variant={showAll ? "outline" : "ghost"} onClick={() => setShowAll(true)}>All</Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {list.map((it) => {
          const Icon = sourceIcon[it.source];
          const done = it.status !== "pending";
          return (
            <article key={it.id} className={cn("flex flex-col rounded-xl border border-border bg-surface p-4", done && "opacity-60")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-ink"><ShieldAlert className="size-4 text-destructive" />{it.kind}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="size-3.5" />From a {it.source.toLowerCase()} · {it.user} · {it.detected}</p>
                </div>
                <AdminStatus s={it.status} />
              </div>
              <p className="mt-3 rounded-lg bg-background p-3 text-sm text-foreground"><Masked text={it.excerpt} /></p>
              {!done ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" className="h-8" onClick={() => { set(it, "approved"); logAction("Approve", "Content", label(it), "Not sensitive"); toast.success("Approved"); }}><CheckCircle2 className="size-3.5" />Approve</Button>
                  <Button size="sm" variant="outline" className="h-8" onClick={() => { set(it, "redacted"); logAction("Redact", "Content", label(it), it.kind); toast.success("Sensitive part redacted"); }}><EyeOff className="size-3.5" />Redact</Button>
                  <Button size="sm" variant="outline" className="h-8 text-destructive" onClick={() => setReq({ title: `Remove this ${it.source.toLowerCase()}`, confirmLabel: "Remove", destructive: true, onConfirm: (r) => { set(it, "removed"); logAction("Remove", "Content", label(it), r); toast.success("Removed"); } })}><Trash2 className="size-3.5" />Remove</Button>
                  <Button size="sm" variant="outline" className="h-8 text-destructive" onClick={() => setReq({ title: `Suspend ${it.user}`, confirmLabel: "Suspend", withDuration: true, destructive: true, onConfirm: (r, d) => { set(it, "removed"); logAction("Suspend", "User", it.user, `${r} · ${d}`); toast.success(`${it.user} suspended`); } })}><ShieldBan className="size-3.5" />Suspend user</Button>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
      {!list.length ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Queue is empty.</p> : null}
      <ReasonDialog request={req} onClose={() => setReq(null)} />
    </div>
  );
}
