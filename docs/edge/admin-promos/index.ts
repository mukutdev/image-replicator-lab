import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Admin-only promo codes (B4). Separate from the "payments" function so live checkout is untouched.
// Codes live in Stripe; checkout already accepts them (allow_promotion_codes).
//   "list":       {} -> { codes: PromoRow[] }
//   "create":     { code, percent_off? (1-100) | amount_off_cents?, max_redemptions?, expires_at? (ISO), first_time_only? } -> { code: PromoRow }
//   "set_active": { id, active } -> { ok }
// Works with old and new Stripe API versions (coupon moved under promotion.coupon).
// deno-lint-ignore-file no-explicit-any

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function stripe(path: string, key: string, params?: Record<string, string>) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: params ? "POST" : "GET",
    headers: { Authorization: `Bearer ${key}`, ...(params ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    body: params ? new URLSearchParams(params) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message ?? `Stripe ${res.status}`);
  return data;
}

const couponId = (p: any): string | null => {
  const c = p?.coupon ?? p?.promotion?.coupon;
  return typeof c === "string" ? c : c?.id ?? null;
};

function row(p: any, coupons: Map<string, any>) {
  const c = (typeof p?.coupon === "object" && p.coupon) || coupons.get(couponId(p) ?? "") || {};
  return {
    id: p.id, code: p.code, active: !!p.active,
    percent_off: c.percent_off ?? null, amount_off_cents: c.amount_off ?? null,
    times_redeemed: p.times_redeemed ?? 0, max_redemptions: p.max_redemptions ?? null,
    expires_at: p.expires_at ? new Date(p.expires_at * 1000).toISOString() : null,
    first_time_only: !!p.restrictions?.first_time_transaction,
    created_at: p.created ? new Date(p.created * 1000).toISOString() : null,
    livemode: !!p.livemode,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const key = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
  if (!key) return json({ error: "Payments aren't set up yet." }, 503);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "Please sign in again." }, 401);
  const { data: isAdmin } = await admin.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (!isAdmin) return json({ error: "Admins only." }, 403);

  const body = await req.json().catch(() => ({}));
  try {
    if (body.action === "list") {
      const [codes, coupons] = await Promise.all([stripe("promotion_codes?limit=100", key), stripe("coupons?limit=100", key)]);
      const map = new Map<string, any>((coupons?.data ?? []).map((c: any) => [c.id, c]));
      return json({ codes: (codes?.data ?? []).map((p: any) => row(p, map)) });
    }

    if (body.action === "create") {
      const code = String(body.code ?? "").trim().toUpperCase();
      if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return json({ error: "Code must be 3-30 letters, numbers, - or _." }, 400);
      const pct = body.percent_off != null ? Number(body.percent_off) : null;
      const amt = body.amount_off_cents != null ? Number(body.amount_off_cents) : null;
      if ((pct == null) === (amt == null)) return json({ error: "Choose a percent or a dollar discount." }, 400);
      if (pct != null && (!Number.isFinite(pct) || pct <= 0 || pct > 100)) return json({ error: "Percent must be between 1 and 100." }, 400);
      if (amt != null && (!Number.isInteger(amt) || amt < 100 || amt > 100000)) return json({ error: "Dollar discount must be between $1 and $1,000." }, 400);
      const max = body.max_redemptions != null && body.max_redemptions !== "" ? Number(body.max_redemptions) : null;
      if (max != null && (!Number.isInteger(max) || max < 1 || max > 100000)) return json({ error: "Max uses must be a whole number." }, 400);
      let exp: number | null = null;
      if (body.expires_at) {
        exp = Math.floor(new Date(String(body.expires_at)).getTime() / 1000);
        if (!Number.isFinite(exp) || exp * 1000 <= Date.now() + 60_000) return json({ error: "End date must be in the future." }, 400);
      }

      const coupon = await stripe("coupons", key, {
        duration: "once",
        name: `JobsAnytime ${code}`.slice(0, 40),
        ...(pct != null ? { percent_off: String(pct) } : { amount_off: String(amt), currency: "usd" }),
        "metadata[created_by]": user.id,
      });
      const extra: Record<string, string> = {
        code,
        ...(max != null ? { max_redemptions: String(max) } : {}),
        ...(exp != null ? { expires_at: String(exp) } : {}),
        ...(body.first_time_only ? { "restrictions[first_time_transaction]": "true" } : {}),
        "metadata[created_by]": user.id,
      };
      let promo: any;
      try { promo = await stripe("promotion_codes", key, { coupon: coupon.id, ...extra }); }
      catch (e) {
        // Newer Stripe API versions take the coupon under promotion[...]
        if (!/coupon|promotion/i.test(String(e))) throw e;
        promo = await stripe("promotion_codes", key, { "promotion[type]": "coupon", "promotion[coupon]": coupon.id, ...extra });
      }
      await admin.from("audit_log").insert({ actor_id: user.id, action: "promo.created", target_type: "promo_code", target_id: null, details: { code, stripe_id: promo.id, percent_off: pct, amount_off_cents: amt, max_redemptions: max, expires_at: body.expires_at ?? null } });
      return json({ code: row(promo, new Map([[coupon.id, coupon]])) });
    }

    if (body.action === "set_active") {
      const id = String(body.id ?? "");
      if (!/^promo_[A-Za-z0-9]+$/.test(id)) return json({ error: "Code not found." }, 404);
      const active = body.active === true;
      await stripe(`promotion_codes/${id}`, key, { active: active ? "true" : "false" });
      await admin.from("audit_log").insert({ actor_id: user.id, action: active ? "promo.enabled" : "promo.disabled", target_type: "promo_code", target_id: null, details: { stripe_id: id } });
      return json({ ok: true });
    }
  } catch (e) {
    console.error(String(e));
    const msg = String((e as Error).message ?? e);
    return json({ error: /already exists/i.test(msg) ? "That code already exists." : `Stripe: ${msg}` }, 502);
  }
  return json({ error: "Unknown action." }, 400);
});
