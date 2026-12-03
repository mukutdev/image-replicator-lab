import { supabase } from "@/integrations/supabase/client";
import { paymentErrorMessage, PaymentsError } from "@/lib/payments";

/** C27: offer after a free post is submitted. Prices come from price_settings (offer_free_blast / offer_free_blast_featured); the server decides the amount. */
export type FreeOffer = "blast" | "blast_featured";
type InvokeFn = (body: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
const invokePayments: InvokeFn = (body) => supabase.functions.invoke("payments", { body });

/** Returns the Stripe URL. After paying, the employer lands on /employer/jobs?upgrade=success (same confirm flow as the Featured upgrade). */
export async function startOfferCheckout(jobId: string, offer: FreeOffer, origin: string, invoke: InvokeFn = invokePayments): Promise<string> {
  const { data, error } = await invoke({ action: "create_offer_checkout", job_id: jobId, offer, origin, return_path: "/employer/jobs" });
  if (error) throw new PaymentsError(await paymentErrorMessage(error));
  const d = data as { url?: string; error?: string } | null;
  if (d?.error) throw new PaymentsError(d.error);
  if (!d?.url) throw new PaymentsError("Payment couldn't be started. Please try again.");
  return d.url;
}
