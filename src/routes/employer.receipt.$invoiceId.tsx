import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { paidSessionReceipt } from "@/lib/payments";
import { PaymentReceipt } from "@/components/employer/PaymentReceipt";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/app";
import { pageHead } from "@/lib/seo";

const receiptQuery = (userId: string, reference: string) => queryOptions({ queryKey: ["employer", "receipt", userId, reference], queryFn: () => paidSessionReceipt(reference) });

export const Route = createFileRoute("/employer/receipt/$invoiceId")({
  head: () => pageHead("Payment receipt", "Print your JobsAnytime payment receipt."),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(receiptQuery(context.session.userId, params.invoiceId)),
  component: Receipt,
  errorComponent: ReceiptError,
});

function ReceiptError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <PageContainer size="narrow">
      <section className="space-y-4" role="alert">
        <PageHeader title="Receipt unavailable" description={error instanceof Error ? error.message : "This receipt couldn't be loaded. Please try again."} />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => { void router.invalidate(); reset(); }}>Try again</Button>
          <Button asChild variant="outline"><Link to="/employer/billing">Back to billing</Link></Button>
        </div>
      </section>
    </PageContainer>
  );
}

function Receipt() {
  const { session } = Route.useRouteContext();
  const { invoiceId } = Route.useParams();
  const { data } = useSuspenseQuery(receiptQuery(session.userId, invoiceId));
  if (data) return <PageContainer size="default"><PaymentReceipt receipt={data} userId={session.userId} fullId={invoiceId} /></PageContainer>;
  return <PageContainer size="narrow"><section className="space-y-4"><PageHeader title="Receipt unavailable" description="No paid payment was found for this reference in your account." /><Button asChild variant="outline"><Link to="/employer/billing">Back to billing</Link></Button></section></PageContainer>;
}
