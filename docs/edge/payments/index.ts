import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { sessionDiscount, sessionDone, stripeApi as stripe, syncSubscription, syncWithInvoices } from "./plans.ts";

// Payments via Stripe Checkout. Prices and names come from price_settings (Admin -> Pricing); the browser never decides the amount.
//   "create_checkout":        { job_id, product: "standard" | "featured" | "bomb", origin? } -> { url }   ("standard" = Blast, "featured" = Advanced, "bomb" = Bomb: Advanced + 2 extra WhatsApp rounds)
//   "create_upgrade_checkout": { job_id, origin?, return_path? } -> { url }                  live Blast post -> Advanced (same end date)
//   "create_offer_checkout":   { job_id, offer: "blast" | "blast_featured", origin? } -> { url }  free post just submitted -> Blast / Advanced at the offer price
//   "create_referral_checkout": { application_id, origin? } -> { url }   employer pays a referral bonus that is due (hire made) to JobsAnytime; held 30 days
//   "admin_refund_referral":    { application_id } -> { ok }             admin: refund a held referral bonus to the employer (hire left within 30 days)
//   "create_credit_checkout": { pack: "credits_10" | ... OR amount_cents ($10-$1,000), company_id?, origin? } -> { url }
//   "create_pack_checkout":   { pack?: "pack_3" | "pack_5" | ..., company_id?, origin?, return_path? } -> { url }   post pack (posts never expire); no pack = first pack
//   "create_plan_checkout":   { plan, agree: true, company_id?, origin?, return_path? } -> { url, trial_days }   monthly plan (auto-renews)
//                              verified-only plans need an approved agency; first plan of a company gets the plan's free trial days
//   "plan_cancel" / "plan_resume": { company_id? } -> { ok, plan }                           cancel at period end / undo
//   "billing_portal":         { company_id?, origin?, return_path? } -> { url }                Stripe page to update the card / see invoices
//   "plan_sync":              { company_id? } -> { ok }                                       refresh plan status from Stripe
//   "confirm":                { session_id } -> { ok, job_id?, product, kind, receipt }        after returning from Stripe (the webhook does the same)
//   "sync_all":               { key } one-time key from the daily cron
// Promo codes (made in the Stripe dashboard or Admin -> Promo codes) can be typed on the Stripe page for job posts, packs and plans; not for interview credit.
// Dec 3 (B5/B6/B7): company price overrides (company_price_overrides) apply to posts, packs and plans; pack chosen by key;
// credit, packs, plans, cancel/resume and the billing portal are for the company OWNER only (team members can still pay for a job post).
// v16 (Dec 3, B1b): "bomb" product (price row post_bomb). fulfill_job_payment turns a bomb payment into a Featured post. Rollback: remove the bomb line.
const PRODUCTS: Record<string, { key: string; fallback: string; blurb: string }> = {
  standard: { key: "post_standard", fallback: "Blast", blurb: "30 days on JobsAnytime" },
  featured: { key: "post_featured", fallback: "Advanced", blurb: "30 days on JobsAnytime, featured placement" },
  bomb: { key: "post_bomb", fallback: "Bomb", blurb: "30 days on JobsAnytime, featured placement, 2 extra WhatsApp rounds" },
};
const UPGRADE_KEY = "addon_featured_upgrade";
// v18 (Dec 4, C32): referral bonuses paid through JobsAnytime (create_referral_checkout, admin_refund_referral). Rollback: remove those two blocks.
// v17 (Dec 4, C27): free-post offer (price rows offer_free_blast / offer_free_blast_featured). Rollback: remove OFFERS and the create_offer_checkout block.
const OFFERS: Record<string, { key: string; fallback: string; blurb: string }> = {
  blast: { key: "offer_free_blast", fallback: "Blast", blurb: "Upgrade your free post to Blast" },
  blast_featured: { key: "offer_free_blast_featured", fallback: "Blast + Featured", blurb: "Upgrade your free post to Blast with featured placement" },
};
const CUSTOM_MIN = 1000, CUSTOM_MAX = 100000; // custom credit top-up limits, in cents
const DEFAULT_SITE = "https://jobsanytime.mukutdev.site";
const ORIGIN_OK = [/^https:\/\/jobsanytime\.mukutdev\.site$/, /^https:\/\/([a-z0-9-]+\.)*jobsanytime\.(ai|net|com)$/, /^https:\/\/[a-z0-9-]+\.lovable\.app$/, /^https:\/\/[a-z0-9-]+\.lovableproject\.com$/, /^http:\/\/localhost:\d+$/];
const RETURN_OK = /^\/employer\/[A-Za-z0-9\-/]{0,60}(\?[A-Za-z0-9=&_\-]{0,160})?$/;
const LIVE = ["trialing", "active", "past_due", "unpaid"];
const OWNER_ONLY = "Billing is managed by your account owner.";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const money = (c: number) => `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`;

async function receiptFor(admin: ReturnType<typeof createClient>, paymentId: string) {
  const { data: p } = await admin.from("payments").select("id, product, amount_cents, list_cents, discount_cents, promo_code, currency, status, paid_at, livemode, stripe_payment_intent, job_id, subscription_id").eq("id", paymentId).maybeSingle();
  if (!p) return null;
  const { data: j } = p.job_id ? await admin.from("jobs").select("id, title, slug, status").eq("id", p.job_id).maybeSingle() : { data: null };
  const { data: ps } = await admin.from("price_settings").select("label, kind, quantity").eq("key", p.product).maybeSingle();
  const { data: sub } = p.subscription_id ? await admin.from("company_subscriptions").select("current_period_end, status").eq("id", p.subscription_id).maybeSingle() : { data: null };
  return {
    product: p.product, label: ps?.label ?? null, kind: ps?.kind ?? (p.product === "credits" ? "credits" : "post"), quantity: ps?.quantity ?? null,
    amount_cents: p.amount_cents, list_cents: p.list_cents ?? p.amount_cents, discount_cents: p.discount_cents ?? 0, promo_code: p.promo_code ?? null, currency: p.currency, status: p.status, paid_at: p.paid_at, test_mode: !p.livemode,
    reference: String(p.stripe_payment_intent ?? p.id).slice(-10).toUpperCase(),
    job: j ? { id: j.id, title: j.title, slug: j.slug, status: j.status } : null,
    renews_at: sub?.current_period_end ?? null,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const key = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
  if (!key) return json({ error: "Payments aren't set up yet." }, 503);
  if (key.startsWith("sk_live") && Deno.env.get("STRIPE_ALLOW_LIVE") !== "true") return json({ error: "Live payments are not enabled yet." }, 503);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));

  // ---------- Daily sync (cron, one-time key) ----------
  if (body.action === "sync_all") {
    const { data: ok } = await admin.rpc("consume_ops_key", { _key: String(body.key ?? ""), _purpose: "plan_sync" });
    if (ok !== true) return json({ error: "Forbidden" }, 403);
    const since = new Date(Date.now() - 3 * 86400_000).toISOString();
    const { data: subs } = await admin.from("company_subscriptions").select("stripe_subscription_id, status, updated_at")
      .or(`status.in.(${[...LIVE, "incomplete"].join(",")}),updated_at.gt."${since}"`).limit(500);
    let synced = 0, failed = 0;
    for (const s of subs ?? []) {
      try { await syncWithInvoices(admin, key, s.stripe_subscription_id); synced++; } catch (e) { failed++; console.error("sync_all", s.stripe_subscription_id, String(e)); }
    }
    return json({ ok: true, synced, failed });
  }

  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "Please sign in again." }, 401);
  const { data: prof } = await admin.from("profiles").select("suspended").eq("id", user.id).maybeSingle();
  if (prof?.suspended) return json({ error: "Your account is paused, please contact support." }, 403);
  const { data: isAdmin } = await admin.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  const origin = typeof body.origin === "string" && ORIGIN_OK.some((r) => r.test(body.origin)) ? body.origin : DEFAULT_SITE;
  const returnTo = (fallback: string, extra: string) => {
    const path = typeof body.return_path === "string" && RETURN_OK.test(body.return_path) ? body.return_path : fallback;
    return `${origin}${path}${path.includes("?") ? "&" : "?"}${extra}`;
  };

  // The signed-in user's company (members only; admins may act for a company on cancel / resume / sync).
  // ownerOnly: team members (member_role "member") are refused; returns "member" so the caller can say why.
  async function companyFor(allowAdmin: boolean, ownerOnly = false): Promise<string | null | "member"> {
    let companyId = typeof body.company_id === "string" ? body.company_id : "";
    if (!companyId) {
      const { data: m } = await admin.from("company_members").select("company_id").eq("user_id", user!.id).order("company_id").limit(1).maybeSingle();
      companyId = m?.company_id ?? "";
    }
    if (!/^[0-9a-f-]{36}$/.test(companyId)) return null;
    const { data: member } = await admin.from("company_members").select("user_id, member_role").eq("company_id", companyId).eq("user_id", user!.id).maybeSingle();
    if (allowAdmin && isAdmin) return companyId;
    if (!member) return null;
    if (ownerOnly && member.member_role !== "owner") return "member";
    return companyId;
  }
  // Company price (override) for a product, else the list price passed in.
  async function priceFor(companyId: string, productKey: string, listCents: number): Promise<number> {
    const { data } = await admin.from("company_price_overrides").select("cents").eq("company_id", companyId).eq("key", productKey).maybeSingle();
    const c = Number(data?.cents);
    return Number.isInteger(c) && c >= 100 ? c : listCents;
  }
  async function liveSub(companyId: string) {
    const { data } = await admin.from("company_subscriptions").select("id, stripe_subscription_id, stripe_customer_id, status, cancel_at_period_end, updated_at")
      .eq("company_id", companyId).in("status", LIVE).order("created_at", { ascending: false }).limit(1).maybeSingle();
    return data;
  }
  async function lastCustomer(companyId: string) {
    const { data } = await admin.from("company_subscriptions").select("stripe_customer_id").eq("company_id", companyId).not("stripe_customer_id", "is", null)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    return data?.stripe_customer_id ?? null;
  }

  // ---------- Pay for one job post ----------
  if (body.action === "create_checkout") {
    const product = PRODUCTS[String(body.product)];
    if (!product) return json({ error: "Please choose a package." }, 400);
    const { data: price } = await admin.from("price_settings").select("cents, label").eq("key", product.key).maybeSingle();
    const listCents = Number(price?.cents);
    if (!Number.isInteger(listCents) || listCents < 100) { console.error("price missing", product.key, price); return json({ error: "This option isn't available right now. Please contact support." }, 503); }
    const productName = `${price?.label || product.fallback} job post`;
    const jobId = String(body.job_id ?? "");
    const { data: job } = await admin.from("jobs").select("id, title, status, company_id, paid_at, is_demo").eq("id", jobId).maybeSingle();
    if (!job) return json({ error: "Job not found." }, 404);
    const { data: member } = await admin.from("company_members").select("user_id").eq("company_id", job.company_id).eq("user_id", user.id).maybeSingle();
    if (!member && !isAdmin) return json({ error: "You can only pay for your own company's jobs." }, 403);
    if (job.is_demo) return json({ error: "Sample jobs can't be paid for." }, 400);
    if (job.paid_at) return json({ error: "This job is already paid for." }, 409);
    if (!["draft", "rejected"].includes(job.status)) return json({ error: "Only draft jobs can be paid for." }, 409);
    const cents = await priceFor(job.company_id, product.key, listCents);

    const { data: pay, error: payErr } = await admin.from("payments")
      .insert({ company_id: job.company_id, job_id: job.id, user_id: user.id, product: body.product, amount_cents: cents })
      .select("id").single();
    if (payErr || !pay) { console.error(payErr); return json({ error: "Couldn't start the payment. Please try again." }, 500); }

    try {
      const session = await stripe("checkout/sessions", key, {
        mode: "payment",
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(cents),
        "line_items[0][price_data][product_data][name]": productName,
        allow_promotion_codes: "true",
        "line_items[0][price_data][product_data][description]": `${job.title.slice(0, 200)} · ${product.blurb}`,
        customer_email: user.email ?? "",
        client_reference_id: pay.id,
        "metadata[payment_id]": pay.id,
        "metadata[job_id]": job.id,
        "payment_intent_data[metadata][payment_id]": pay.id,
        "payment_intent_data[metadata][job_id]": job.id,
        success_url: `${origin}/employer/payment/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/employer/payment/canceled?job=${job.id}`,
        expires_at: String(Math.floor(Date.now() / 1000) + 60 * 60),
      });
      await admin.from("payments").update({ stripe_session_id: session.id, livemode: !!session.livemode }).eq("id", pay.id);
      return json({ url: session.url, test_mode: !session.livemode, amount_cents: cents });
    } catch (e) {
      console.error(String(e));
      await admin.from("payments").update({ status: "failed" }).eq("id", pay.id);
      return json({ error: "Couldn't open the payment page. Please try again." }, 502);
    }
  }

  // ---------- Upgrade a live Blast post to Advanced (same end date) ----------
  if (body.action === "create_upgrade_checkout") {
    const { data: price } = await admin.from("price_settings").select("cents, label").eq("key", UPGRADE_KEY).maybeSingle();
    const cents = Number(price?.cents);
    if (!Number.isInteger(cents) || cents < 100) { console.error("price missing", UPGRADE_KEY, price); return json({ error: "Upgrades aren't available right now. Please contact support." }, 503); }
    const jobId = String(body.job_id ?? "");
    if (!/^[0-9a-f-]{36}$/.test(jobId)) return json({ error: "Job not found." }, 404);
    const { data: job } = await admin.from("jobs").select("id, title, status, company_id, post_type, expires_at, is_demo").eq("id", jobId).maybeSingle();
    if (!job) return json({ error: "Job not found." }, 404);
    const { data: member } = await admin.from("company_members").select("user_id").eq("company_id", job.company_id).eq("user_id", user.id).maybeSingle();
    if (!member && !isAdmin) return json({ error: "You can only upgrade your own company's jobs." }, 403);
    if (job.is_demo) return json({ error: "Sample jobs can't be upgraded." }, 400);
    if (job.post_type === "featured") return json({ error: "This job is already Advanced." }, 409);
    if (job.post_type !== "standard") return json({ error: "Only Blast posts can be upgraded to Advanced." }, 409);
    if (!["active", "pending_approval", "paused"].includes(job.status) || (job.expires_at && new Date(job.expires_at).getTime() <= Date.now())) {
      return json({ error: "Only live jobs can be upgraded." }, 409);
    }

    const { data: pay, error: payErr } = await admin.from("payments")
      .insert({ company_id: job.company_id, job_id: job.id, user_id: user.id, product: UPGRADE_KEY, amount_cents: cents })
      .select("id").single();
    if (payErr || !pay) { console.error(payErr); return json({ error: "Couldn't start the payment. Please try again." }, 500); }
    try {
      const session = await stripe("checkout/sessions", key, {
        mode: "payment",
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(cents),
        "line_items[0][price_data][product_data][name]": price?.label || "Upgrade to Advanced",
        allow_promotion_codes: "true",
        "line_items[0][price_data][product_data][description]": `${job.title.slice(0, 200)} · Featured placement until the post ends`,
        customer_email: user.email ?? "",
        client_reference_id: pay.id,
        "metadata[payment_id]": pay.id,
        "metadata[job_id]": job.id,
        "metadata[product]": UPGRADE_KEY,
        "payment_intent_data[metadata][payment_id]": pay.id,
        "payment_intent_data[metadata][job_id]": job.id,
        success_url: returnTo("/employer/jobs", "upgrade=success&session_id={CHECKOUT_SESSION_ID}"),
        cancel_url: returnTo("/employer/jobs", "upgrade=canceled"),
        expires_at: String(Math.floor(Date.now() / 1000) + 60 * 60),
      });
      await admin.from("payments").update({ stripe_session_id: session.id, livemode: !!session.livemode }).eq("id", pay.id);
      return json({ url: session.url, test_mode: !session.livemode, amount_cents: cents });
    } catch (e) {
      console.error(String(e));
      await admin.from("payments").update({ status: "failed" }).eq("id", pay.id);
      return json({ error: "Couldn't open the payment page. Please try again." }, 502);
    }
  }

  // ---------- Free post just submitted -> Blast / Blast + Featured at the offer price ----------
  if (body.action === "create_offer_checkout") {
    const offer = OFFERS[String(body.offer)];
    if (!offer) return json({ error: "Please choose an option." }, 400);
    const { data: price } = await admin.from("price_settings").select("cents, label").eq("key", offer.key).maybeSingle();
    const listCents = Number(price?.cents);
    if (!Number.isInteger(listCents) || listCents < 100) { console.error("price missing", offer.key, price); return json({ error: "This offer isn't available right now." }, 503); }
    const jobId = String(body.job_id ?? "");
    if (!/^[0-9a-f-]{36}$/.test(jobId)) return json({ error: "Job not found." }, 404);
    const { data: job } = await admin.from("jobs").select("id, title, status, company_id, post_type, paid_at, expires_at, is_demo").eq("id", jobId).maybeSingle();
    if (!job) return json({ error: "Job not found." }, 404);
    const { data: member } = await admin.from("company_members").select("user_id").eq("company_id", job.company_id).eq("user_id", user.id).maybeSingle();
    if (!member && !isAdmin) return json({ error: "You can only upgrade your own company's jobs." }, 403);
    if (job.is_demo) return json({ error: "Sample jobs can't be upgraded." }, 400);
    if (job.post_type !== "free" || job.paid_at) return json({ error: "This offer is only for free posts." }, 409);
    if (!["active", "pending_approval", "paused"].includes(job.status) || (job.expires_at && new Date(job.expires_at).getTime() <= Date.now())) {
      return json({ error: "Only live or in-review jobs can be upgraded." }, 409);
    }
    const cents = await priceFor(job.company_id, offer.key, listCents);
    const { data: pay, error: payErr } = await admin.from("payments")
      .insert({ company_id: job.company_id, job_id: job.id, user_id: user.id, product: offer.key, amount_cents: cents })
      .select("id").single();
    if (payErr || !pay) { console.error(payErr); return json({ error: "Couldn't start the payment. Please try again." }, 500); }
    try {
      const session = await stripe("checkout/sessions", key, {
        mode: "payment",
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(cents),
        "line_items[0][price_data][product_data][name]": price?.label || offer.fallback,
        allow_promotion_codes: "true",
        "line_items[0][price_data][product_data][description]": `${job.title.slice(0, 200)} · ${offer.blurb}`,
        customer_email: user.email ?? "",
        client_reference_id: pay.id,
        "metadata[payment_id]": pay.id,
        "metadata[job_id]": job.id,
        "metadata[product]": offer.key,
        "payment_intent_data[metadata][payment_id]": pay.id,
        "payment_intent_data[metadata][job_id]": job.id,
        success_url: returnTo("/employer/jobs", "upgrade=success&session_id={CHECKOUT_SESSION_ID}"),
        cancel_url: returnTo("/employer/jobs", "upgrade=canceled"),
        expires_at: String(Math.floor(Date.now() / 1000) + 60 * 60),
      });
      await admin.from("payments").update({ stripe_session_id: session.id, livemode: !!session.livemode }).eq("id", pay.id);
      return json({ url: session.url, test_mode: !session.livemode, amount_cents: cents });
    } catch (e) {
      console.error(String(e));
      await admin.from("payments").update({ status: "failed" }).eq("id", pay.id);
      return json({ error: "Couldn't open the payment page. Please try again." }, 502);
    }
  }

  // ---------- Referral bonus: employer pays JobsAnytime (C32) ----------
  if (body.action === "create_referral_checkout") {
    const appId = String(body.application_id ?? "");
    if (!/^[0-9a-f-]{36}$/.test(appId)) return json({ error: "Referral not found." }, 404);
    const { data: app } = await admin.from("applications").select("id, job_id, referral_state, referral_bonus, referrer_id, referral_flagged_at").eq("id", appId).maybeSingle();
    if (!app || !app.referrer_id) return json({ error: "Referral not found." }, 404);
    const { data: job } = await admin.from("jobs").select("id, title, company_id").eq("id", app.job_id).maybeSingle();
    if (!job) return json({ error: "Referral not found." }, 404);
    const { data: member } = await admin.from("company_members").select("user_id").eq("company_id", job.company_id).eq("user_id", user.id).maybeSingle();
    if (!member && !isAdmin) return json({ error: "Only the hiring company can pay this bonus." }, 403);
    if (app.referral_state !== "due") return json({ error: app.referral_state === "held" || app.referral_state === "paid" ? "This bonus is already paid." : "This bonus isn't due yet. It is due once the candidate is marked Hired." }, 409);
    if (app.referral_flagged_at) return json({ error: "This referral is flagged. Our team will check it first." }, 409);
    const cents = Math.round(Number(app.referral_bonus) * 100);
    if (!Number.isInteger(cents) || cents < 100) return json({ error: "This bonus amount can't be paid online. Please contact support." }, 400);
    const { data: pay, error: payErr } = await admin.from("payments")
      .insert({ company_id: job.company_id, job_id: job.id, user_id: user.id, product: "referral_bonus", amount_cents: cents })
      .select("id").single();
    if (payErr || !pay) { console.error(payErr); return json({ error: "Couldn't start the payment. Please try again." }, 500); }
    await admin.from("applications").update({ referral_payment_id: pay.id }).eq("id", app.id).eq("referral_state", "due");
    try {
      const session = await stripe("checkout/sessions", key, {
        mode: "payment",
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(cents),
        "line_items[0][price_data][product_data][name]": "Referral bonus",
        "line_items[0][price_data][product_data][description]": `${job.title.slice(0, 200)} · Paid to the referrer by JobsAnytime after 30 days; refunded if the hire leaves within 30 days`,
        customer_email: user.email ?? "",
        client_reference_id: pay.id,
        "metadata[payment_id]": pay.id,
        "metadata[job_id]": job.id,
        "metadata[product]": "referral_bonus",
        "metadata[application_id]": app.id,
        "payment_intent_data[metadata][payment_id]": pay.id,
        "payment_intent_data[metadata][application_id]": app.id,
        success_url: returnTo("/employer/referrals", "referral=success&session_id={CHECKOUT_SESSION_ID}"),
        cancel_url: returnTo("/employer/referrals", "referral=canceled"),
        expires_at: String(Math.floor(Date.now() / 1000) + 60 * 60),
      });
      await admin.from("payments").update({ stripe_session_id: session.id, livemode: !!session.livemode }).eq("id", pay.id);
      return json({ url: session.url, test_mode: !session.livemode, amount_cents: cents });
    } catch (e) {
      console.error(String(e));
      await admin.from("payments").update({ status: "failed" }).eq("id", pay.id);
      return json({ error: "Couldn't open the payment page. Please try again." }, 502);
    }
  }

  // ---------- Admin: refund a held referral bonus to the employer (C32) ----------
  if (body.action === "admin_refund_referral") {
    if (!isAdmin) return json({ error: "Admins only." }, 403);
    const appId = String(body.application_id ?? "");
    if (!/^[0-9a-f-]{36}$/.test(appId)) return json({ error: "Referral not found." }, 404);
    const { data: app } = await admin.from("applications").select("id, referral_state, referral_payment_id, referral_bonus").eq("id", appId).maybeSingle();
    if (!app) return json({ error: "Referral not found." }, 404);
    if (app.referral_state !== "held" || !app.referral_payment_id) return json({ error: "Only a bonus that is on hold can be refunded." }, 409);
    const { data: pay } = await admin.from("payments").select("id, status, stripe_payment_intent, amount_cents").eq("id", app.referral_payment_id).maybeSingle();
    if (!pay || pay.status !== "paid" || !pay.stripe_payment_intent) return json({ error: "The payment for this bonus wasn't found." }, 409);
    try {
      await stripe("refunds", key, { payment_intent: pay.stripe_payment_intent, "metadata[application_id]": app.id, reason: "requested_by_customer" });
    } catch (e) {
      console.error("refund", String(e));
      return json({ error: "Stripe couldn't refund this payment. Please refund it in the Stripe dashboard." }, 502);
    }
    await admin.from("payments").update({ status: "refunded" }).eq("id", pay.id);
    await admin.from("applications").update({ referral_state: "refunded", referral_refunded_at: new Date().toISOString() }).eq("id", app.id);
    await admin.from("audit_log").insert({ actor_id: user.id, action: "referral_refunded", target_type: "application", target_id: app.id, details: { amount_cents: pay.amount_cents, payment_id: pay.id } });
    return json({ ok: true });
  }

  // ---------- Buy interview credit ----------
  if (body.action === "create_credit_checkout") {
    let pack: { cents: number };
    if (body.amount_cents != null && body.pack == null) {
      const c = Number(body.amount_cents);
      if (!Number.isInteger(c) || c % 100 !== 0) return json({ error: "Please enter a whole dollar amount." }, 400);
      if (c < CUSTOM_MIN || c > CUSTOM_MAX) return json({ error: `Please enter an amount between $${CUSTOM_MIN / 100} and $${(CUSTOM_MAX / 100).toLocaleString("en-US")}.` }, 400);
      pack = { cents: c };
    } else {
      const packKey = String(body.pack ?? "");
      if (!/^credits_[a-z0-9_]{1,20}$/.test(packKey)) return json({ error: "Please choose an amount." }, 400);
      const { data: row } = await admin.from("price_settings").select("key, label, cents, kind").eq("key", packKey).maybeSingle();
      if (!row || row.kind !== "credits" || !Number.isInteger(row.cents) || row.cents < 100) return json({ error: "This amount isn't available right now." }, 400);
      pack = { cents: row.cents };
    }
    const companyId = await companyFor(false, true);
    if (companyId === "member") return json({ error: OWNER_ONLY }, 403);
    if (!companyId) return json({ error: "Please set up your company first." }, 400);

    const { data: pay, error: payErr } = await admin.from("payments")
      .insert({ company_id: companyId, job_id: null, user_id: user.id, product: "credits", amount_cents: pack.cents })
      .select("id").single();
    if (payErr || !pay) { console.error(payErr); return json({ error: "Couldn't start the payment. Please try again." }, 500); }
    try {
      const session = await stripe("checkout/sessions", key, {
        mode: "payment",
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(pack.cents),
        "line_items[0][price_data][product_data][name]": "Interview credit",
        "line_items[0][price_data][product_data][description]": `${money(pack.cents)} of credit for voice and video interviews on JobsAnytime`,
        customer_email: user.email ?? "",
        client_reference_id: pay.id,
        "metadata[payment_id]": pay.id,
        "metadata[product]": "credits",
        "payment_intent_data[metadata][payment_id]": pay.id,
        success_url: `${origin}/employer/billing?credits=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/employer/billing?credits=canceled`,
        expires_at: String(Math.floor(Date.now() / 1000) + 60 * 60),
      });
      await admin.from("payments").update({ stripe_session_id: session.id, livemode: !!session.livemode }).eq("id", pay.id);
      return json({ url: session.url, test_mode: !session.livemode, amount_cents: pack.cents });
    } catch (e) {
      console.error(String(e));
      await admin.from("payments").update({ status: "failed" }).eq("id", pay.id);
      return json({ error: "Couldn't open the payment page. Please try again." }, 502);
    }
  }

  // ---------- Buy a post pack ----------
  if (body.action === "create_pack_checkout") {
    const companyId = await companyFor(false, true);
    if (companyId === "member") return json({ error: OWNER_ONLY }, 403);
    if (!companyId) return json({ error: "Please set up your company first." }, 400);
    const packKey = typeof body.pack === "string" && body.pack ? body.pack : null;
    if (packKey && !/^pack_[a-z0-9_]{1,20}$/.test(packKey)) return json({ error: "Please choose a pack." }, 400);
    let q = admin.from("price_settings").select("key, label, cents, quantity").eq("kind", "pack").gte("cents", 100).not("quantity", "is", null);
    if (packKey) q = q.eq("key", packKey);
    const { data: row } = await q.order("sort_order").order("quantity").limit(1).maybeSingle();
    if (!row) return json({ error: "Packs aren't available right now." }, 503);
    const cents = await priceFor(companyId, row.key, row.cents);
    const { data: blast } = await admin.from("price_settings").select("label").eq("key", "post_standard").maybeSingle();
    const { data: pay, error: payErr } = await admin.from("payments")
      .insert({ company_id: companyId, job_id: null, user_id: user.id, product: row.key, amount_cents: cents }).select("id").single();
    if (payErr || !pay) { console.error(payErr); return json({ error: "Couldn't start the payment. Please try again." }, 500); }
    try {
      const session = await stripe("checkout/sessions", key, {
        mode: "payment",
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(cents),
        "line_items[0][price_data][product_data][name]": row.label,
        allow_promotion_codes: "true",
        "line_items[0][price_data][product_data][description]": `${row.quantity} ${blast?.label || "Blast"} job posts on JobsAnytime. Use them any time; they never expire.`,
        customer_email: user.email ?? "",
        client_reference_id: pay.id,
        "metadata[payment_id]": pay.id,
        "metadata[product]": row.key,
        "payment_intent_data[metadata][payment_id]": pay.id,
        success_url: returnTo("/employer/billing", "pack=success&session_id={CHECKOUT_SESSION_ID}"),
        cancel_url: returnTo("/employer/billing", "pack=canceled"),
        expires_at: String(Math.floor(Date.now() / 1000) + 60 * 60),
      });
      await admin.from("payments").update({ stripe_session_id: session.id, livemode: !!session.livemode }).eq("id", pay.id);
      return json({ url: session.url, test_mode: !session.livemode, amount_cents: cents });
    } catch (e) {
      console.error(String(e));
      await admin.from("payments").update({ status: "failed" }).eq("id", pay.id);
      return json({ error: "Couldn't open the payment page. Please try again." }, 502);
    }
  }

  // ---------- Start a monthly plan ----------
  if (body.action === "create_plan_checkout") {
    if (body.agree !== true) return json({ error: "Please agree to the billing terms first." }, 400);
    const companyId = await companyFor(false, true);
    if (companyId === "member") return json({ error: OWNER_ONLY }, 403);
    if (!companyId) return json({ error: "Please set up your company first." }, 400);
    const planKey = String(body.plan ?? "");
    const { data: plan } = await admin.from("plans").select("key, label").eq("key", planKey).maybeSingle();
    const { data: price } = await admin.from("price_settings").select("cents").eq("key", planKey).maybeSingle();
    if (!plan || !Number.isInteger(price?.cents) || price!.cents < 100) return json({ error: "Please choose a plan." }, 400);
    const cents = await priceFor(companyId, plan.key, price!.cents);
    const current = await liveSub(companyId);
    if (current) return json({ error: "You already have a monthly plan. To change plans, please contact support." }, 409);
    // Verified-agency rule + free trial (first plan of the company only)
    const { data: rules, error: rulesErr } = await admin.rpc("plan_checkout_check", { _company: companyId, _plan: plan.key });
    if (rulesErr || !rules) { console.error(rulesErr); return json({ error: "Couldn't start the payment. Please try again." }, 500); }
    if (rules.ok !== true) return json({ error: String(rules.error ?? "This plan isn't available."), needs_verification: rules.needs_verification === true }, 403);
    const trialDays = Number.isInteger(rules.trial_days) && rules.trial_days > 0 ? Math.min(rules.trial_days, 30) : 0;

    const { data: pay, error: payErr } = await admin.from("payments")
      .insert({ company_id: companyId, job_id: null, user_id: user.id, product: plan.key, amount_cents: cents }).select("id").single();
    if (payErr || !pay) { console.error(payErr); return json({ error: "Couldn't start the payment. Please try again." }, 500); }
    const customer = await lastCustomer(companyId);
    try {
      const session = await stripe("checkout/sessions", key, {
        mode: "subscription",
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(cents),
        "line_items[0][price_data][recurring][interval]": "month",
        "line_items[0][price_data][product_data][name]": `${plan.label} plan`,
        allow_promotion_codes: "true",
        ...(customer ? { customer } : { customer_email: user.email ?? "" }),
        ...(trialDays ? { "subscription_data[trial_period_days]": String(trialDays) } : {}),
        client_reference_id: pay.id,
        "metadata[payment_id]": pay.id,
        "metadata[product]": plan.key,
        "metadata[company_id]": companyId,
        "subscription_data[metadata][company_id]": companyId,
        "subscription_data[metadata][plan_key]": plan.key,
        "subscription_data[metadata][created_by]": user.id,
        "subscription_data[metadata][payment_id]": pay.id,
        success_url: returnTo("/employer/billing", "plan=success&session_id={CHECKOUT_SESSION_ID}"),
        cancel_url: returnTo("/employer/billing", "plan=canceled"),
        expires_at: String(Math.floor(Date.now() / 1000) + 60 * 60),
      });
      await admin.from("payments").update({ stripe_session_id: session.id, livemode: !!session.livemode }).eq("id", pay.id);
      await admin.from("audit_log").insert({ actor_id: user.id, action: "plan.checkout_started", target_type: "company", target_id: companyId, details: { plan: plan.key, amount_cents: cents, list_cents: price!.cents, agreed_terms: true, trial_days: trialDays } });
      return json({ url: session.url, test_mode: !session.livemode, amount_cents: cents, trial_days: trialDays });
    } catch (e) {
      console.error(String(e));
      await admin.from("payments").update({ status: "failed" }).eq("id", pay.id);
      return json({ error: "Couldn't open the payment page. Please try again." }, 502);
    }
  }

  // ---------- Cancel at the end of the month / undo ----------
  if (body.action === "plan_cancel" || body.action === "plan_resume") {
    const companyId = await companyFor(true, true);
    if (companyId === "member") return json({ error: OWNER_ONLY }, 403);
    if (!companyId) return json({ error: "Company not found." }, 403);
    const sub = await liveSub(companyId);
    if (!sub) return json({ error: "You don't have an active monthly plan." }, 404);
    try {
      const s = await stripe(`subscriptions/${sub.stripe_subscription_id}`, key, { cancel_at_period_end: body.action === "plan_cancel" ? "true" : "false" });
      await syncSubscription(admin, key, s);
      await admin.from("audit_log").insert({ actor_id: user.id, action: body.action === "plan_cancel" ? "plan.cancel_clicked" : "plan.resume_clicked", target_type: "company", target_id: companyId, details: { subscription: sub.id } });
      const { data: after } = await admin.from("company_subscriptions").select("status, cancel_at_period_end, current_period_end").eq("id", sub.id).maybeSingle();
      return json({ ok: true, plan: after });
    } catch (e) {
      console.error(String(e));
      return json({ error: "Couldn't update your plan. Please try again." }, 502);
    }
  }

  // ---------- Update card / see invoices (Stripe billing page) ----------
  if (body.action === "billing_portal") {
    const companyId = await companyFor(false, true);
    if (companyId === "member") return json({ error: OWNER_ONLY }, 403);
    if (!companyId) return json({ error: "Company not found." }, 403);
    const customer = await lastCustomer(companyId);
    if (!customer) return json({ error: "There's no card on file yet." }, 404);
    try {
      const s = await stripe("billing_portal/sessions", key, { customer, return_url: returnTo("/employer/billing", "portal=done") });
      return json({ url: s.url });
    } catch (e) {
      console.error("portal", String(e));
      return json({ error: "Card updates aren't available yet. Please contact support." }, 409);
    }
  }

  // ---------- Refresh plan from Stripe ----------
  if (body.action === "plan_sync") {
    const companyId = await companyFor(true);
    if (!companyId || companyId === "member") return json({ error: "Company not found." }, 403);
    const sub = await liveSub(companyId);
    if (!sub) return json({ ok: true, plan: null });
    if (Date.now() - new Date(sub.updated_at).getTime() < 60_000) return json({ ok: true, fresh: true });
    try { await syncWithInvoices(admin, key, sub.stripe_subscription_id); return json({ ok: true }); }
    catch (e) { console.error(String(e)); return json({ error: "Couldn't refresh your plan right now." }, 502); }
  }

  // ---------- Confirm after returning from Stripe ----------
  if (body.action === "confirm") {
    const sessionId = String(body.session_id ?? "");
    if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) return json({ error: "Invalid payment reference." }, 400);
    const { data: pay } = await admin.from("payments").select("id, company_id, status, job_id, product, subscription_id").eq("stripe_session_id", sessionId).maybeSingle();
    if (!pay) return json({ error: "Payment not found." }, 404);
    const { data: member } = await admin.from("company_members").select("user_id").eq("company_id", pay.company_id).eq("user_id", user.id).maybeSingle();
    if (!member && !isAdmin) return json({ error: "Not allowed." }, 403);
    const { data: ps } = await admin.from("price_settings").select("kind").eq("key", pay.product).maybeSingle();
    const isPlan = ps?.kind === "plan";
    if (pay.status === "paid" && (!isPlan || pay.subscription_id)) {
      return json({ ok: true, job_id: pay.job_id, already_paid: true, product: pay.product, kind: ps?.kind ?? pay.product, receipt: await receiptFor(admin, pay.id) });
    }

    try {
      const s = await stripe(`checkout/sessions/${sessionId}?expand[]=discounts.promotion_code`, key);
      if (!sessionDone(s)) return json({ ok: false, status: s.payment_status, message: "Payment not completed yet." }, 202);
      const disc = await sessionDiscount(key, s);
      const { data, error } = await admin.rpc("fulfill_job_payment", {
        _session_id: s.id, _payment_intent: s.payment_intent ?? null, _amount_cents: s.amount_total, _livemode: !!s.livemode,
        _discount_cents: disc.cents, _promo_code: disc.code,
      });
      if (error) { console.error(error); return json({ error: "Payment received but we couldn't update your account. We'll fix it shortly." }, 500); }
      if (s.mode === "subscription" && s.subscription) {
        await syncSubscription(admin, key, typeof s.subscription === "string" ? s.subscription : s.subscription.id, { checkout_session_id: s.id, invoice_id: typeof s.invoice === "string" ? s.invoice : s.invoice?.id ?? null });
      }
      return json({ ...(data as Record<string, unknown>), receipt: await receiptFor(admin, pay.id) });
    } catch (e) {
      console.error(String(e));
      return json({ error: "Couldn't check the payment. Please refresh in a moment." }, 502);
    }
  }

  return json({ error: "Unknown action." }, 400);
});
