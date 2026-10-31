import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/db/errors";

export type PaidProduct = "standard" | "featured";

/** Flip to false when Stripe goes live — removes the test-card notice. */
export const PAYMENTS_TEST_MODE = true;
export const TEST_MODE_NOTICE = "Test mode: use card 4242 4242 4242 4242, any future date, any CVC";

export const PAYMENT_SUCCESS = "Payment received. Your job is now waiting for approval.";
export const PAYMENT_CANCELED = "Payment canceled. Your job is saved as a draft.";
export const PAYMENT_PENDING = "We're still confirming your payment — it will show on your job shortly.";

export class PaymentsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentsError";
  }
}

type InvokeFn = (body: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;

const defaultInvoke: InvokeFn = (body) => supabase.functions.invoke("payments", { body });

/** Best-effort message from a functions.invoke failure (reads the response body when present). */
export async function paymentErrorMessage(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response } | null)?.context;
  if (ctx) {
    try {
      const body = (await ctx.json()) as { error?: string; message?: string };
      if (body.error || body.message) return body.error ?? body.message!;
    } catch {
      /* fall through */
    }
  }
  const msg = (error as { message?: string } | null)?.message;
  return msg && msg !== "Edge Function returned a non-2xx status code" ? msg : "Payment couldn't be started. Please try again.";
}

/** Start Stripe checkout for a paid job post; returns the URL to redirect to. */
export async function startCheckout(jobId: string, product: PaidProduct, origin: string, invoke: InvokeFn = defaultInvoke): Promise<string> {
  const { data, error } = await invoke({ action: "create_checkout", job_id: jobId, product, origin });
  if (error) throw new PaymentsError(await paymentErrorMessage(error));
  const url = (data as { url?: string } | null)?.url;
  if (!url) throw new PaymentsError("Payment couldn't be started. Please try again.");
  return url;
}

/** True when the confirm response means the payment is fully recorded. */
export function isConfirmComplete(data: unknown): boolean {
  const d = data as Record<string, unknown> | null;
  if (!d) return false;
  if (d["ok"] === true || d["paid"] === true) return true;
  const s = String(d["status"] ?? "").toLowerCase();
  return ["complete", "completed", "paid", "succeeded", "success"].includes(s);
}

/** True when the confirm response means "not completed yet" (edge returns 202). */
export function isConfirmPending(data: unknown): boolean {
  const d = data as Record<string, unknown> | null;
  if (!d) return true;
  if (d["pending"] === true) return true;
  const s = String(d["status"] ?? "").toLowerCase();
  return ["pending", "processing", "incomplete"].includes(s);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Confirm a checkout session after redirect back; retries while the edge function says 202/pending. */
export async function confirmPayment(
  sessionId: string,
  opts: { invoke?: InvokeFn; delay?: (ms: number) => Promise<void>; maxAttempts?: number } = {},
): Promise<void> {
  const invoke = opts.invoke ?? defaultInvoke;
  const delay = opts.delay ?? sleep;
  const maxAttempts = opts.maxAttempts ?? 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const { data, error } = await invoke({ action: "confirm", session_id: sessionId });
    if (error) throw new PaymentsError(await paymentErrorMessage(error));
    if (isConfirmComplete(data)) return;
    if (!isConfirmPending(data)) throw new PaymentsError(PAYMENT_PENDING); // never clear a draft on an unconfirmed response
    if (attempt < maxAttempts) await delay(2000);
  }
  throw new PaymentsError(PAYMENT_PENDING);
}

/** Employer billing history (RLS: own company's payments only). */
export async function listPayments() {
  const res = await supabase
    .from("payments")
    .select("created_at, product, amount_cents, status, job_id, job:jobs(title)")
    .order("created_at", { ascending: false });
  return unwrap(res) ?? [];
}
export type PaymentRow = Awaited<ReturnType<typeof listPayments>>[number];

/** Employer-only: salary of a paid job with hide_salary (not stored in the jobs row). */
export async function getHiddenSalary(jobId: string): Promise<{ salary_min: number | null; salary_max: number | null } | null> {
  const res = await supabase.rpc("job_hidden_salary", { _job_id: jobId });
  const rows = unwrap(res) as { salary_min: number | null; salary_max: number | null }[] | null;
  return rows?.[0] ?? null;
}

export const PAYMENT_PRODUCT_LABEL: Record<string, string> = {
  standard: "Standard post",
  featured: "Featured post",
  pack: "3-post pack",
  plan: "Monthly plan",
};
export const paymentProductLabel = (p: string) => PAYMENT_PRODUCT_LABEL[p] ?? p;

export const PAYMENT_STATUS_LABEL: Record<string, string> = { paid: "Paid", pending: "Pending", expired: "Expired", failed: "Failed" };
export const paymentStatusLabel = (s: string) => PAYMENT_STATUS_LABEL[s] ?? s;

export const PAYMENT_STATUS_CLASS: Record<string, string> = {
  paid: "bg-match-strong text-match-strong-foreground",
  pending: "bg-featured/15 text-ink",
  expired: "bg-muted text-muted-foreground",
  failed: "bg-destructive/10 text-destructive",
};

/** "$89.00" */
export const formatCents = (cents: number) => `$${(cents / 100).toFixed(2)}`;
