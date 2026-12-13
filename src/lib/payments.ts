import { PRICING } from "@/config/plans";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/db/errors";
import { z } from "zod";

/** bomb = Bomb package (B1): Advanced post + 2 extra WhatsApp rounds, price row post_bomb. */
export type PaidProduct = "standard" | "featured" | "bomb" | "credits";

/** Flip to false when Stripe goes live — removes the test-card notice. */
export const PAYMENTS_TEST_MODE = false; // Stripe live since Dec 13, 2026
export const TEST_MODE_NOTICE = "Test mode: use card 4242 4242 4242 4242, any future date, any CVC";

export const PAYMENT_SUCCESS = "Payment received. Your job is now waiting for approval.";
export const PAYMENT_CANCELED = "Payment canceled. Your job is saved as a draft.";
export const PAYMENT_PENDING = "We're still confirming your payment with the bank. You'll get an email receipt as soon as it's done — you can close this page.";
export const PAYMENT_PROCESSING = "Payment processing…";
/** Confirm checks every 3 s for up to 60 s while Stripe answers 202 / ok:false. */
export const CONFIRM_INTERVAL_MS = 3000;
export const CONFIRM_MAX_ATTEMPTS = 20;

export class PaymentsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentsError";
  }
}
/** Still processing after 60 s — never a failure. */
export class PaymentPendingError extends PaymentsError {
  constructor() { super(PAYMENT_PENDING); this.name = "PaymentPendingError"; }
}
export const isPaymentPending = (e: unknown) => e instanceof PaymentPendingError;

type InvokeFn = (body: Record<string, unknown>) => Promise<{ data: unknown; error: unknown; response?: Response }>;
export const PAYMENT_SUPPORT_EMAIL = "support@jobsanytime.ai";
export const receiptSchema = z.object({
  job_id: z.string().nullable().optional(), job_title: z.string().nullable().default(null), product: z.string().min(1),
  label: z.string().nullable().optional(), kind: z.enum(["post", "credits", "pack", "plan"]).nullable().optional(),
  quantity: z.number().nullable().optional(), renews_at: z.string().nullable().optional(),
  date: z.string(), list_cents: z.number().nullable().optional(), discount_cents: z.number().nullable().optional(), promo_code: z.string().nullable().optional(), reference: z.string().min(1).refine((value) => !value.startsWith("cs_"), "A receipt reference is required"), amount_cents: z.number().nonnegative(),
  currency: z.string().default("USD"), email: z.string().optional(), test_mode: z.boolean().default(false),
  job: z.object({ id: z.string(), title: z.string(), slug: z.string(), status: z.string(), expires_at: z.string().nullable().optional() }).nullable().optional(),
});
export type PaymentReceipt = z.infer<typeof receiptSchema>;
export function parsePaymentReceipt(raw: unknown): PaymentReceipt {
  const r = raw as Record<string, unknown> | null;
  if (!r) throw new PaymentsError("Your payment is confirmed, but the receipt isn't ready yet. Please retry shortly.");
  const parsed = receiptSchema.safeParse({ ...r, job_id: r["job_id"] ?? (r["job"] as { id?: string } | null)?.id, job_title: r["job_title"] ?? r["title"] ?? (r["job"] as { title?: string } | null)?.title,
    product: r["product"] ?? r["plan"], date: r["date"] ?? r["paid_at"] ?? r["created_at"], email: r["email"] ?? r["customer_email"] });
  if (!parsed.success) throw new PaymentsError("Your payment is confirmed, but the receipt isn't ready yet. Please retry shortly.");
  return parsed.data;
}
export function receiptPlan(product: string, label?: string | null): string { return product === "credits" ? "Interview credit" : `${label || paymentProductLabel(product)} · 30 days`; }
/** Kind of purchase on a receipt; falls back to the product key. */
export function receiptKind(r: Pick<PaymentReceipt, "kind" | "product">): "post" | "credits" | "pack" | "plan" {
  if (r.kind) return r.kind;
  if (r.product === "credits") return "credits";
  if (r.product.startsWith("pack")) return "pack";
  if (r.product === "standard" || r.product === "featured" || r.product === "bomb") return "post";
  return "plan";
}
/** "3-post pack · 3 Standard posts" / "Employer Monthly plan · monthly" / post wording. */
export function receiptItem(r: Pick<PaymentReceipt, "kind" | "product" | "label" | "quantity">): string {
  const k = receiptKind(r);
  if (k === "pack") return `${r.label || paymentProductLabel(r.product)}${r.quantity != null ? ` · ${r.quantity} posts` : ""}`;
  if (k === "plan") return `${(r.label ?? "Monthly").replace(/ plan$/i, "")} plan · monthly`;
  if (k === "credits") return "Interview credit";
  return receiptPlan(r.product, r.label);
}

const defaultInvoke: InvokeFn = (body) => supabase.functions.invoke("payments", { body });

/** Best-effort message from a functions.invoke failure (reads the response body when present). */
export async function paymentErrorMessage(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response } | null)?.context;
  if (ctx) {
    try {
      const body = (await ctx.clone().json()) as { error?: string; message?: string };
      if (body.error || body.message) return body.error ?? body.message ?? "Payment couldn't be started. Please try again.";
    } catch {
      /* fall through */
    }
  }
  const msg = (error as { message?: string } | null)?.message;
  return msg && msg !== "Edge Function returned a non-2xx status code" ? msg : "Payment couldn't be started. Please try again.";
}

/** Start Stripe checkout for a paid job post; returns the URL to redirect to. */
export async function startCheckout(jobId: string, product: PaidProduct, origin: string, invoke: InvokeFn = defaultInvoke, onAmount?: (cents: number) => void): Promise<string> {
  const { data, error } = await invoke({ action: "create_checkout", job_id: jobId, product, origin });
  if (error) throw new PaymentsError(await paymentErrorMessage(error));
  const url = (data as { url?: string } | null)?.url;
  if (!url) throw new PaymentsError("Payment couldn't be started. Please try again.");
  const amount = (data as { amount_cents?: number } | null)?.amount_cents;
  if (typeof amount === "number" && Number.isFinite(amount)) onAmount?.(amount);
  return url;
}

/** True when the confirm response means the payment is fully recorded. */
export function isConfirmComplete(data: unknown): boolean {
  const d = data as Record<string, unknown> | null;
  if (!d) return false;
  if (d["ok"] === false) return false;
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
  return d["status"] === 202 || ["pending", "processing", "incomplete"].includes(s);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Confirm a checkout session after redirect back; retries while the edge function says 202/pending. */
export async function confirmPayment(
  sessionId: string,
  opts: { invoke?: InvokeFn; delay?: (ms: number) => Promise<void>; maxAttempts?: number } = {},
): Promise<unknown> {
  const invoke = opts.invoke ?? defaultInvoke;
  const delay = opts.delay ?? sleep;
  const maxAttempts = opts.maxAttempts ?? CONFIRM_MAX_ATTEMPTS;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const { data, error, response } = await invoke({ action: "confirm", session_id: sessionId });
    const errorResponse = (error as { context?: Response } | null)?.context;
    const status = response?.status ?? errorResponse?.status;
    if (status && (status < 200 || status >= 300)) throw new PaymentsError(error ? await paymentErrorMessage(error) : "We couldn't confirm your payment. Please try again.");
    if (error && status !== 202) throw new PaymentsError(await paymentErrorMessage(error));
    if (status !== 202 && isConfirmComplete(data)) return data;
    if (status !== 202 && (data as { ok?: boolean } | null)?.ok !== false) return data;
    if (attempt < maxAttempts) await delay(CONFIRM_INTERVAL_MS);
  }
  throw new PaymentPendingError();
}

export async function paidSessionReceipt(sessionId: string, opts: { invoke?: InvokeFn } = {}): Promise<PaymentReceipt | null> {
  const state = unwrap(await supabase.from("payments").select("status").eq("stripe_session_id", sessionId).maybeSingle());
  if (state?.status !== "paid") return null;
  // The confirmation receipt owns the email's reference; never derive it from a session ID.
  const data = await confirmPayment(sessionId, opts);
  return parsePaymentReceipt((data as { receipt?: unknown } | null)?.receipt);
}
export async function confirmPaymentReceipt(sessionId: string, opts: { invoke?: InvokeFn; delay?: (ms: number) => Promise<void>; fallback?: (id: string) => Promise<PaymentReceipt | null> } = {}): Promise<PaymentReceipt> {
  try {
    const data = await confirmPayment(sessionId, opts);
    const result = data as { receipt?: unknown; job_id?: string } | null;
    const receipt = parsePaymentReceipt(result?.receipt);
    return { ...receipt, ...(result?.job_id ? { job_id: result.job_id } : {}) };
  } catch (error) {
    // paidSessionReceipt confirms again; skip that 60 s wait when Stripe is still processing.
    const fallback = await (opts.fallback ?? (isPaymentPending(error) ? async () => null : paidSessionReceipt))(sessionId).catch(() => null);
    if (fallback) return fallback;
    throw error;
  }
}

/** Employer billing history (RLS: own company's payments only). */
export async function listPayments() {
  const res = await supabase
    .from("payments")
    .select("created_at, paid_at, stripe_session_id, product, amount_cents, list_cents, discount_cents, promo_code, status, job_id, job:jobs(title)")
    .order("created_at", { ascending: false });
  return unwrap(res) ?? [];
}
export type PaymentRow = Awaited<ReturnType<typeof listPayments>>[number];

/** History lists money movements only; unfinished checkouts stay in their collapsed section. */
export const completedPayments = <T extends { status: string }>(rows: T[]) => rows.filter(p => p.status === "paid" || p.status === "refunded");
export const unfinishedPayments = <T extends { status: string }>(rows: T[]) => rows.filter(p => p.status !== "paid" && p.status !== "refunded");

/** Employer-only: salary of a paid job with hide_salary (not stored in the jobs row). */
export async function getHiddenSalary(jobId: string): Promise<{ salary_min: number | null; salary_max: number | null } | null> {
  const res = await supabase.rpc("job_hidden_salary", { _job_id: jobId });
  const rows = unwrap(res) as { salary_min: number | null; salary_max: number | null }[] | null;
  return rows?.[0] ?? null;
}

export const paymentProductLabel = (p: string) => {
  if (p === "standard" || p === "post_standard") return PRICING.posts.standard.name || "Job post";
  if (p === "featured" || p === "post_featured") return PRICING.posts.featured.name || "Job post";
  if (p === "bomb" || p === "post_bomb") return "Bombard";
  if (p === "pack" || p === "pack_3") return PRICING.pack.name || "Pack posts";
  if (p === "addon_featured_upgrade") return PRICING.addOns.featuredUpgradeLabel || "Upgrade";
  if (p === "referral_bonus") return "Referral bonus";
  if (p === "offer_free_blast") return `${PRICING.posts.standard.name || "Blast"} (free-post offer)`;
  if (p === "offer_free_blast_featured") return `${PRICING.posts.standard.name || "Blast"} + Featured (free-post offer)`;
  return PRICING.monthly.find(m => m.id === p)?.name || (p === "credits" ? "Interview credit" : p === "plan" ? "Monthly plan" : p);
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = { paid: "Paid", refunded: "Refunded", pending: "Pending", expired: "Checkout not completed", failed: "Failed" };
export const paymentStatusLabel = (s: string) => PAYMENT_STATUS_LABEL[s] ?? s;

export const PAYMENT_STATUS_CLASS: Record<string, string> = {
  paid: "bg-match-strong text-match-strong-foreground",
  refunded: "bg-muted text-muted-foreground",
  pending: "bg-featured/15 text-ink",
  expired: "bg-muted text-muted-foreground",
  failed: "bg-destructive/10 text-destructive",
};

/** "$89.00" */
export const formatCents = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** Compact support reference; the original payment ID is kept unchanged. */
export function shortRef(id: string | null | undefined): string {
  return id ? `JA-${id.slice(-8).toUpperCase()}` : "—";
}

export const PROMO_HINT = "Have a promo code? You can enter it on the secure payment page.";

type PriceRow = { key: string; label: string; cents: number; kind: string; quantity?: number | null };
/** Pack maths from live price_settings: pack row (kind 'pack') vs post_standard. Null when either is missing. */
export function packOffer(rows: PriceRow[] | undefined) {
  const pack = rows?.find((r) => r.kind === "pack");
  const standard = rows?.find((r) => r.key === "post_standard");
  const qty = pack?.quantity ?? 0;
  if (!pack || !qty || qty < 1) return null;
  const perPost = Math.round(pack.cents / qty);
  const savings = standard ? standard.cents * qty - pack.cents : 0;
  return { key: pack.key, cents: pack.cents, quantity: qty, perPostCents: perPost, savingsCents: Math.max(0, savings) };
}

/** Promo breakdown lines; null when there was no discount. amount is what was actually paid. */
export function promoBreakdown(p: { amount_cents: number; list_cents?: number | null | undefined; discount_cents?: number | null | undefined; promo_code?: string | null | undefined }) {
  const discount = p.discount_cents ?? 0;
  if (!(discount > 0)) return null;
  const list = p.list_cents ?? p.amount_cents + discount;
  return { list: formatCents(list), code: p.promo_code ?? "", discount: `−${formatCents(discount)}`, paid: formatCents(p.amount_cents) };
}

/**
 * Product for "pay again" on an unpaid draft: the last post checkout started for this job (so a canceled Bomb checkout restarts as Bomb),
 * else the draft's post type. RLS: company members only.
 */
export async function retryProductFor(jobId: string, postType: string | null | undefined): Promise<"standard" | "featured" | "bomb"> {
  const fallback = postType === "featured" ? "featured" : "standard";
  const { data } = await supabase.from("payments").select("product").eq("job_id", jobId).in("product", ["standard", "featured", "bomb"])
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  const last = (data as { product?: string } | null)?.product;
  return last === "bomb" && postType === "featured" ? "bomb" : fallback;
}
