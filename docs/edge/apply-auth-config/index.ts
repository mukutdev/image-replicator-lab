import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// v17 (Dec 21, Mukut: "move email to Zoho"): sign-in / sign-up code emails (Supabase Auth SMTP) move from Brevo to Zoho CPaaS (ZeptoMail).
// The Zoho token is copied server-side from the existing secret ZEPTO_API_KEY into the Auth SMTP password — it never leaves the server
// and is never returned. One-shot: needs a 15-minute ops key (purpose 'auth_config') and the JA_MGMT_TOKEN secret.
//   { key, action: "smtp_status" } -> current SMTP host/user/sender + email rate limit (no password)
//   { key, action: "smtp_zoho" }   -> host smtp.zeptomail.com:587, user emailapikey, pass = Zoho token, sender noreply@jobsanytime.net
//                                    "JobsAnytime"; email rate limit raised to at least 200/hour.
// (v16, Dec 4, C9: added the "not an employment agency" line to the auth email templates.)
const REF = "gipkdgvikgcgrvajruoj";

Deno.serve(async (req) => {
  const body = await req.json().catch(() => ({}));
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: ok } = await admin.rpc("consume_ops_key", { _key: String(body.key ?? ""), _purpose: "auth_config" });
  if (ok !== true) return Response.json({ ok: false, error: "forbidden" }, { status: 403 });
  const token = Deno.env.get("JA_MGMT_TOKEN") ?? "";
  if (!token) return Response.json({ ok: false, error: "JA_MGMT_TOKEN missing" }, { status: 500 });
  const api = `https://api.supabase.com/v1/projects/${REF}/config/auth`;
  const get = async () => {
    const res = await fetch(api, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`get ${res.status}`);
    const c = await res.json();
    return { smtp_host: c.smtp_host, smtp_port: c.smtp_port, smtp_user: c.smtp_user, smtp_admin_email: c.smtp_admin_email,
      smtp_sender_name: c.smtp_sender_name, smtp_max_frequency: c.smtp_max_frequency, rate_limit_email_sent: c.rate_limit_email_sent,
      external_email_enabled: c.external_email_enabled };
  };
  let before;
  try { before = await get(); } catch (e) { return Response.json({ ok: false, error: String(e) }, { status: 502 }); }
  const save = (d: unknown) => admin.rpc("brevo_check_save", { _data: { auth_smtp: d } });
  if (body.action === "smtp_status") { await save({ status: before }); return Response.json({ ok: true, before }); }
  if (body.action !== "smtp_zoho") return Response.json({ ok: false, error: "unknown action" }, { status: 400 });

  const zoho = (Deno.env.get("ZEPTO_API_KEY") ?? "").trim().replace(/^zoho-enczapikey\s+/i, "");
  if (!zoho) return Response.json({ ok: false, error: "ZEPTO_API_KEY missing" }, { status: 500 });
  const patch = {
    smtp_host: "smtp.zeptomail.com",
    smtp_port: "587",
    smtp_user: "emailapikey",
    smtp_pass: zoho,
    smtp_admin_email: "noreply@jobsanytime.net",
    smtp_sender_name: "JobsAnytime",
    rate_limit_email_sent: Math.max(Number(before.rate_limit_email_sent ?? 0), 200),
  };
  const up = await fetch(api, { method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(patch) });
  if (!up.ok) {
    const detail = (await up.text()).slice(0, 300);
    await save({ error: `patch ${up.status}`, detail, before });
    return Response.json({ ok: false, error: `patch ${up.status}`, detail }, { status: 502 });
  }
  const after = await get().catch(() => null);
  await save({ before, after });
  return Response.json({ ok: true, before, after });
});
