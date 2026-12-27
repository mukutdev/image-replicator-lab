import { useEffect, useRef } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { DataList, fmtDateTime } from "@/components/admin/AdminKit";
import { ListState, readableKind, useAdminAction, useAdminId } from "@/components/admin/LiveAdmin";
import { adminRpc } from "@/lib/admin-rpc";
import { formatCents } from "@/lib/payments";
import { PaymentReference } from "@/components/employer/PaymentReference";
import { pageHead } from "@/lib/seo";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
export const Route = createFileRoute("/admin/health")({ head: () => pageHead("Admin · System health", "Review payments, failed emails and failed candidate screening reviews."), component: Page });
function Page() {
 const id = useAdminId(), qc = useQueryClient(), action = useAdminAction(), timers = useRef<ReturnType<typeof setTimeout>[]>([]);
 useEffect(() => () => timers.current.forEach(clearTimeout), []);
 const payments = useQuery({ queryKey: ["admin", "stuck-payments", id], queryFn: () => adminRpc("admin_stuck_payments") });
 const emails = useQuery({ queryKey: ["admin", "failed-emails", id], queryFn: () => adminRpc("admin_failed_emails", { _limit: 50 }) });
 const reviews = useQuery({ queryKey: ["admin", "failed-reviews", id], queryFn: () => adminRpc("admin_failed_reviews", { _limit: 50 }) });
 const run = (fn: () => Promise<unknown>, message: string) => void action.run(fn, message).catch(() => {});
 const retryEmail = (queueId: string) => run(async () => { await adminRpc("admin_retry_email", { _queue_id: queueId }); timers.current.push(setTimeout(() => { void qc.invalidateQueries({ queryKey: ["admin", "failed-emails", id] }); }, 30_000)); }, "Sending again. Check back in a minute.");
 // Aron #60: say when the checks last ran.
 const checkedAt = Math.max(payments.dataUpdatedAt, emails.dataUpdatedAt, reviews.dataUpdatedAt);
 return <PageContainer size="default" className="space-y-7"><PageHeader title="System health" description={checkedAt ? `Checked ${fmtDateTime(new Date(checkedAt).toISOString())} · refreshes when you open this page` : "Checking…"} />
 <section className="space-y-3"><h2 className="font-semibold">Payments to check</h2><p className="text-sm text-muted-foreground">Paid, but the job wasn't updated. Open the job and approve it, then mark as handled.</p><ListState loading={payments.isLoading} error={payments.error} retry={payments.refetch} />{payments.data && <DataList rows={payments.data} rowKey={r => r.payment_id} empty="No payments need checking." cols={[{ label:"Job",render:r=>r.job_title },{label:"Company",render:r=>r.company},{label:"Product",render:r=>readableKind(r.product)},{label:"Amount",render:r=>formatCents(r.amount_cents)},{label:"Paid",render:r=>fmtDateTime(r.paid_at)},{label:"Reference",className:"break-all",render:r=><PaymentReference id={r.reference} />}]} actions={r=><><Button variant="outline" asChild><Link to="/admin/jobs" search={{ job: r.job_id }}>Open job</Link></Button><Button loading={action.pending} disabled={action.pending} onClick={()=>run(()=>adminRpc("admin_dismiss",{_kind:"stuck_payment",_ref_id:r.payment_id}),"Marked as handled.")}>Mark handled</Button></>} />}</section>
 <section className="space-y-3"><h2 className="font-semibold">Emails that didn't send</h2><ListState loading={emails.isLoading} error={emails.error} retry={emails.refetch} />{emails.data && <DataList rows={emails.data} rowKey={r=>r.id} empty="No failed emails in the last 14 days." cols={[{label:"Kind",render:r=>r.kind === "test" ? "Test email" : readableKind(r.kind)},{label:"Created",render:r=>fmtDateTime(r.created_at)},{label:"Attempts",render:r=>r.attempts},{label:"Error",className:"break-words",render:r=>r.error ? <TooltipProvider><Tooltip><TooltipTrigger asChild><span tabIndex={0} className="line-clamp-2 break-words">{r.error}</span></TooltipTrigger><TooltipContent className="max-w-xs break-words">{r.error}</TooltipContent></Tooltip></TooltipProvider> : "—"}]} actions={r=><><Button loading={action.pending} disabled={action.pending} onClick={()=>retryEmail(r.id)}>Retry</Button><Button variant="outline" disabled={action.pending} onClick={()=>run(()=>adminRpc("admin_dismiss",{_kind:"failed_email",_ref_id:r.id}),"Dismissed.")}>Dismiss</Button></>} />}</section>
 <section className="space-y-3"><h2 className="font-semibold">Interview reviews that failed</h2><ListState loading={reviews.isLoading} error={reviews.error} retry={reviews.refetch} />{reviews.data && <DataList rows={reviews.data} rowKey={r=>r.session_id} empty="No failed interview reviews." cols={[{label:"Job",render:r=>r.job_title},{label:"Company",render:r=>r.company_name},{label:"Job seeker",render:r=>r.candidate_name || "Name not added"},{label:"Status",render:r=>readableKind(r.status)},{label:"Submitted",render:r=>fmtDateTime(r.submitted_at)},{label:"Error",className:"break-words",render:r=>r.error}]} actions={r=><><Button loading={action.pending} disabled={action.pending} onClick={()=>run(()=>adminRpc("admin_retry_review",{_session_id:r.session_id}),"Review restarted. Usually ready in under a minute.")}>Retry review</Button><Button variant="outline" disabled={action.pending} onClick={()=>run(()=>adminRpc("admin_dismiss",{_kind:"failed_review",_ref_id:r.session_id}),"Dismissed.")}>Dismiss</Button></>} />}</section></PageContainer>;
}
