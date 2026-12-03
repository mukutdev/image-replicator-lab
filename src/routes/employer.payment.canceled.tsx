import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { CreditCard } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/app";
import { getJobById } from "@/lib/db/jobs";
import { retryProductFor, startCheckout } from "@/lib/payments";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/employer/payment/canceled")({
  head: () => pageHead("Payment canceled", "Your JobsAnytime job draft is saved. Restart payment when you are ready."),
  validateSearch: (s: Record<string, unknown>): { job?: string } => typeof s["job"] === "string" ? { job: s["job"] } : {}, component: Canceled,
});
function Canceled() {
  const { job } = Route.useSearch();
  const retry = useMutation({ mutationFn: async () => {
    if (!job) throw new Error("Choose your saved draft in My jobs to try payment again.");
    const saved = await getJobById(job);
    if (!saved || !["featured", "standard"].includes(saved.post_type)) throw new Error("This job isn't available for payment. Please check My jobs.");
    window.location.assign(await startCheckout(job, await retryProductFor(job, saved.post_type), window.location.origin));
  }, onError: (e) => toast.error(e instanceof Error ? e.message : "Payment couldn't be started. Please try again.") });
  return <PageContainer size="narrow" className="text-center">
    <section className="space-y-4 rounded-lg border border-border bg-surface p-6 sm:p-8">
      <PageHeader title="Payment canceled" description="Payment canceled. No charge was made. Your job is saved as a draft." />
      <CreditCard className="mx-auto size-10 text-muted-foreground" />
      <div className="grid gap-2 sm:grid-cols-2"><Button disabled={!job} loading={retry.isPending} loadingText="Opening checkout…" onClick={() => retry.mutate()}>Try again</Button><Button variant="outline" asChild><Link to="/employer/jobs">Back to my jobs</Link></Button></div>
    </section>
  </PageContainer>;
}