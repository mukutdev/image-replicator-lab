import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { PageContainer } from "@/components/app";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/admin/AdminKit";
import { ListState, useAdminAction, useAdminId } from "@/components/admin/LiveAdmin";
import { cleanDomain, deleteEmployerDomain, employerDomainsQuery, saveEmployerDomain, type EmployerDomain } from "@/lib/employer-domains";
import { countLabel } from "@/lib/admin-display";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/employer-names")({
  head: () => pageHead("Admin · Employer names", "Show an employer name on WhatsApp jobs based on the contact email's domain."),
  component: Page,
});

type Edit = { row: EmployerDomain | null };

function Page() {
  const id = useAdminId(), options = employerDomainsQuery(id), list = useQuery(options), action = useAdminAction();
  const [edit, setEdit] = useState<Edit | null>(null), [remove, setRemove] = useState<EmployerDomain | null>(null);
  const rows = list.data ?? [];
  return <PageContainer size="default" className="space-y-5">
    <PageHeader title="Employer names" description="Jobs from WhatsApp show “Private employer”. When the job's contact email is on one of these domains, the name here is shown instead. Changes apply to new and existing jobs right away." />
    <div className="flex justify-end"><Button disabled={action.pending} onClick={() => setEdit({ row: null })}><Plus className="size-4" />Add employer name</Button></div>
    <ListState loading={list.isLoading} error={list.error} retry={list.refetch} />
    {!list.isLoading && !list.error && !rows.length && <p className="py-8 text-center text-muted-foreground">No employer names yet. Every WhatsApp job shows “Private employer”.</p>}
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">{rows.map(r => <li key={r.domain} className="flex flex-wrap items-center gap-3 p-4">
      <div className="min-w-0 flex-1"><p className="font-semibold text-ink">{r.label}</p><p className="break-words text-sm text-muted-foreground [overflow-wrap:anywhere]">@{r.domain} · {countLabel(r.jobs_live, "live job")}</p></div>
      <Button variant="outline" disabled={action.pending} onClick={() => setEdit({ row: r })}><Pencil className="size-4" />Edit</Button>
      <Button variant="ghost" size="icon" aria-label={`Remove ${r.label}`} disabled={action.pending} onClick={() => setRemove(r)}><Trash2 className="size-4" /></Button>
    </li>)}</ul>
    {edit && <Editor row={edit.row} pending={action.pending} close={() => setEdit(null)}
      save={async (domain, label) => { await action.run(async () => { await saveEmployerDomain(domain, label, edit.row?.domain ?? null); await list.refetch(); }, "Saved. Jobs on the site are updated."); setEdit(null); }} />}
    <ConfirmDialog open={!!remove} onOpenChange={open => { if (!open) setRemove(null); }} title={`Remove ${remove?.label ?? ""}?`}
      description={`Jobs with a @${remove?.domain ?? ""} contact email will show “Private employer” again.`} confirmLabel="Remove" destructive
      onConfirm={async () => { if (remove) await action.run(async () => { await deleteEmployerDomain(remove.domain); await list.refetch(); }, "Removed.").catch(() => {}); setRemove(null); }} />
  </PageContainer>;
}

function Editor({ row, pending, close, save }: { row: EmployerDomain | null; pending: boolean; close: () => void; save: (domain: string, label: string) => Promise<void> }) {
  const [domain, setDomain] = useState(row?.domain ?? ""), [label, setLabel] = useState(row?.label ?? "");
  const clean = cleanDomain(domain), valid = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(clean) && label.trim().length > 0;
  return <Dialog open onOpenChange={open => { if (!open) close(); }}>
    <DialogContent>
      <DialogHeader><DialogTitle>{row ? "Edit employer name" : "Add employer name"}</DialogTitle><DialogDescription>Example: domain bhirednyc.com, name Bhired NYC.</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (valid && !pending) void save(clean, label).catch(() => {}); }}>
        <div className="space-y-2"><Label htmlFor="employer-domain">Email domain</Label><Input id="employer-domain" value={domain} onChange={e => setDomain(e.target.value)} placeholder="bhirednyc.com" autoComplete="off" />
          {domain && clean !== domain.trim() && <p className="text-xs text-muted-foreground">Will be saved as {clean || "—"}</p>}</div>
        <div className="space-y-2"><Label htmlFor="employer-label">Name to show on jobs</Label><Input id="employer-label" value={label} onChange={e => setLabel(e.target.value)} placeholder="Bhired NYC" maxLength={120} autoComplete="off" /></div>
        <DialogFooter><Button type="button" variant="outline" onClick={close}>Cancel</Button><Button type="submit" disabled={!valid || pending}>{pending ? "Saving…" : "Save"}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
