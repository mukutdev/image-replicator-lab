import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageContainer } from "@/components/app";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { ListState, useAdminAction } from "@/components/admin/LiveAdmin";
import { adminAgencyQuery, agencyRowSchema, packageRpc } from "@/lib/package-access";
import { shortDate } from "@/lib/plans";
import { pageHead } from "@/lib/seo";
import type { z } from "zod";

export const Route = createFileRoute("/admin/agency-verification")({ head: () => pageHead("Admin · Agency verification", "Review agency verification requests and recorded decisions."), component: AgencyVerificationPage });
function AgencyVerificationPage() {
  const { session } = Route.useRouteContext();
  const [status, setStatus] = useState("requested");
  const q = useQuery(adminAgencyQuery(session.userId, status));
  const qc = useQueryClient();
  const action = useAdminAction();
  const [reject, setReject] = useState<z.infer<typeof agencyRowSchema> | null>(null);
  const [note, setNote] = useState("");
  const decide = (company: string, decision: "verified" | "rejected") => action.run(async () => {
    await packageRpc("admin_set_agency_verification", { _company: company, _status: decision, _admin_note: decision === "rejected" ? note.trim() : "" });
    await qc.invalidateQueries({ queryKey: ["admin", "agency-verification"] });
    setReject(null);
  }, decision === "verified" ? "Agency approved" : "Agency rejected");
  return <PageContainer className="space-y-5"><PageHeader title="Agency verification" />
    <Tabs value={status} onValueChange={setStatus}><TabsList data-tour="admin-agency-tabs" className="flex h-auto flex-wrap">{["requested", "verified", "rejected", "all"].map(s => <TabsTrigger key={s} value={s}>{s[0]?.toUpperCase()}{s.slice(1)}</TabsTrigger>)}</TabsList></Tabs>
    <ListState loading={q.isLoading} error={q.error} retry={q.refetch} />
    {q.data?.length === 0 ? <p className="text-sm text-muted-foreground">{status === "requested" ? "No agency is waiting for verification. Agencies already checked are on the Verified tab." : "No agency verifications to show."}</p> : null}
    <div className="divide-y divide-border">{q.data?.map(r => <article key={r.company_id} className="grid gap-3 py-4 lg:grid-cols-[2fr_1fr_2fr_auto]">
      <div className="min-w-0"><h2 className="font-semibold text-ink">{r.company_name}</h2><p className="text-sm text-muted-foreground">{r.account_type} · {[r.city, r.state].filter(Boolean).join(", ")}</p>{r.website ? <p className="break-words text-sm">{r.website}</p> : null}</div>
      <dl className="text-sm"><dt className="text-xs text-muted-foreground">Requested</dt><dd>{shortDate(r.requested_at)}</dd><dt className="mt-1 text-xs text-muted-foreground">Status</dt><dd>{r.status}</dd></dl>
      <div className="min-w-0 break-words text-sm"><p className="text-xs text-muted-foreground">Note</p><p className="whitespace-pre-wrap">{r.note || "—"}</p>{r.admin_note ? <p className="mt-2 text-muted-foreground">{r.admin_note}</p> : null}</div>
      <div data-tour="admin-agency-decide" className="flex flex-wrap gap-2 self-start"><Button size="sm" disabled={action.pending || r.status === "verified"} onClick={() => void decide(r.company_id, "verified").catch(() => {})}>Approve</Button><Button size="sm" variant="outline" disabled={action.pending || r.status === "rejected"} onClick={() => { setNote(""); setReject(r); }}>Reject</Button></div>
    </article>)}</div>
    <Dialog open={!!reject} onOpenChange={v => { if (!v && !action.pending) setReject(null); }}><DialogContent><DialogHeader><DialogTitle>Reject {reject?.company_name}?</DialogTitle><DialogDescription>The agency will see your note.</DialogDescription></DialogHeader><Label htmlFor="reject-agency">Short note</Label><Textarea id="reject-agency" maxLength={500} value={note} onChange={e => setNote(e.target.value)} /><DialogFooter><Button variant="outline" disabled={action.pending} onClick={() => setReject(null)}>Cancel</Button><Button variant="destructive" loading={action.pending} disabled={!note.trim()} onClick={() => { if (reject) void decide(reject.company_id, "rejected").catch(() => {}); }}>Reject</Button></DialogFooter></DialogContent></Dialog>
  </PageContainer>;
}