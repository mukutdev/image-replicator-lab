import { createFileRoute } from "@tanstack/react-router";
import { track } from "@/lib/site-analytics";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/app";
import { PaymentReceipt } from "@/components/employer/PaymentReceipt";
import { InterviewSetupCard } from "@/components/employer/InterviewSetupCard";
import { confirmPaymentReceipt, isPaymentPending, listPayments, PAYMENT_PENDING, PAYMENT_PROCESSING, PAYMENT_SUPPORT_EMAIL } from "@/lib/payments";
import { clearPaidPostDraft, readDraft } from "@/lib/form-drafts";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/payment/success")({
  head: () => pageHead("Payment receipt", "Your JobsAnytime job post payment confirmation and receipt."),
  validateSearch: (s: Record<string, unknown>): { session_id?: string; job?: string } => ({
    ...(typeof s["session_id"] === "string" ? { session_id: s["session_id"] } : {}),
    ...(typeof s["job"] === "string" ? { job: s["job"] } : {}),
  }), component: Success,
});
function Success() {
  const { session } = Route.useRouteContext();
  const { session_id, job } = Route.useSearch();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["employer", "payment-receipt", session.userId, session_id],
    queryFn: () => { if (!session_id) throw new Error("Payment reference missing. Please contact support."); return confirmPaymentReceipt(session_id); }, retry: false,
  });
  useEffect(() => {
    if (!q.data) return;
    // payment_completed itself is sent by the database; this only marks that the buyer saw the receipt.
    track("payment_confirmed_page", { product: q.data.product, kind: q.data.kind });
    const draft = readDraft(`ja:draft:post-job:${session.userId}`);
    const id = q.data.job_id ?? job;
    // Without a job id, don't discard a possibly unrelated local draft.
    if (id && draft?.checkoutJobId === id) clearPaidPostDraft(session.userId, id);
    else if (!id && draft?.checkoutJobId) {
      const draftJobId = draft.checkoutJobId;
      void listPayments().then((payments) => { if (payments.some((p) => p.job_id === draftJobId && p.status === "paid")) clearPaidPostDraft(session.userId, draftJobId); }).catch(() => {});
    }
    void qc.invalidateQueries({ queryKey: ["employer", "jobs"] });
    void qc.invalidateQueries({ queryKey: ["employer", "billing"] });
    void qc.invalidateQueries({ queryKey: ["employer", "can-contact-candidates"] });
  }, [q.data, session.userId, job, qc]);
  if (q.isPending) return <PageContainer size="narrow"><div className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-lg border border-border bg-surface p-6 text-center" role="status"><Loader2 className="size-8 animate-spin text-emerald motion-reduce:animate-none" /><p className="font-semibold text-ink">{PAYMENT_PROCESSING}</p><p className="text-sm text-muted-foreground">This can take up to a minute.</p></div></PageContainer>;
  if (q.isError && isPaymentPending(q.error)) return <PageContainer size="narrow"><div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-lg border border-border bg-surface p-6 text-center" role="status"><Mail className="size-8 text-primary" aria-hidden /><p className="max-w-md text-ink">{PAYMENT_PENDING}</p></div></PageContainer>;
  if (q.isError) return <PageContainer size="narrow" className="text-center"><div className="space-y-4 rounded-lg border border-border bg-surface p-6"><PageHeader title="We couldn't confirm your payment yet." description="If you were charged, it will appear in Billing within a few minutes." /><div className="flex flex-wrap justify-center gap-2"><Button onClick={() => void q.refetch()} loading={q.isFetching} loadingText="Confirming…">Retry</Button><Button variant="outline" asChild><a href={`mailto:${PAYMENT_SUPPORT_EMAIL}`}><Mail className="size-4" />Contact support</a></Button></div></div></PageContainer>;
  const jobId = q.data.job_id ?? job;
  return <PageContainer size="default"><PaymentReceipt receipt={q.data} userId={session.userId} fullId={session_id} />{jobId ? <div className="mx-auto max-w-3xl"><InterviewSetupCard jobId={jobId} /></div> : null}</PageContainer>;
}