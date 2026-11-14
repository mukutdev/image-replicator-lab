import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { paidSessionReceipt } from "@/lib/payments";
import { PaymentReceipt } from "@/components/employer/PaymentReceipt";
import { Button } from "@/components/ui/button";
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
    <section className="mx-auto max-w-2xl space-y-4" role="alert">
      <h1 className="text-2xl font-bold text-ink">Receipt unavailable</h1>
      <p className="text-muted-foreground">{error instanceof Error ? error.message : "This receipt couldn't be loaded. Please try again."}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => { void router.invalidate(); reset(); }}>Try again</Button>
        <Button asChild variant="outline"><Link to="/employer/billing">Back to billing</Link></Button>
      </div>
    </section>
  );
}

function Receipt() {
  const { session } = Route.useRouteContext();
  const { invoiceId } = Route.useParams();
  const { data } = useSuspenseQuery(receiptQuery(session.userId, invoiceId));
  if (data) return <PaymentReceipt receipt={data} userId={session.userId} fullId={invoiceId} />;
  return <section className="mx-auto max-w-2xl space-y-4"><h1 className="text-2xl font-bold text-ink">Receipt unavailable</h1><p className="text-muted-foreground">No paid payment was found for this reference in your account.</p><Button asChild variant="outline"><Link to="/employer/billing">Back to billing</Link></Button></section>;
}
