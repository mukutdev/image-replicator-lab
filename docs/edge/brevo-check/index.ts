// Diagnostics (admin use only; verify_jwt on). Results go to private.brevo_check only.
// Dec 18 v8: {"waha_groups": true} lists the WAHA session's WhatsApp groups with "only admins can send" and
// whether our number is an admin, to find which group refuses our posts (403 forbidden).
// (Earlier versions: Brevo account/delivery stats, applicant export, Zoho test — see client-requests-2026-12-17.md.)
import { createClient } from "npm:@supabase/supabase-js@2";
import { sendMail } from "./mailer.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let body: { waha_groups?: boolean; waha_me?: boolean; brevo_status?: boolean; email_restored?: "dry_run" | "send" } = {};
  try { body = await req.json(); } catch { /* empty */ }
  // Dec 18 v10: one-off "you can sign in now" email to people stuck during the Dec 17 email outage
  // (list from public.email_restored_recipients(); one email each; result per address saved to private.brevo_check).
  if (body.email_restored === "dry_run" || body.email_restored === "send") {
    const { data: rows, error } = await db.rpc("email_restored_recipients");
    if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
    const list = (rows ?? []) as { email: string; full_name: string | null }[];
    if (body.email_restored === "dry_run") {
      await db.rpc("brevo_check_save", { _data: { email_restored: "dry_run", n: list.length } });
      return Response.json({ ok: true, n: list.length });
    }
    const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
    const results: { email: string; via?: string; error?: string }[] = [];
    for (const r of list) {
      const first = (r.full_name ?? "").split(/\s+/)[0] ?? "";
      const hi = first && !first.includes("@") && first.length <= 30 ? `Hi ${esc(first)},` : "Hi,";
      const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;max-width:560px">
<p>${hi}</p>
<p>You tried to sign in to JobsAnytime yesterday, but our sign-in emails were delayed. Sorry about that. It's fixed now.</p>
<p>Just go to the sign-in page and request a new code. It arrives within a minute. (Old codes from yesterday have expired.)</p>
<p><a href="https://jobsanytime.net/login" style="display:inline-block;background:#0e7490;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold">Sign in to JobsAnytime</a></p>
<p>Thank you for your patience,<br>JobsAnytime</p></div>`;
      try {
        const via = await sendMail({ from: { name: "JobsAnytime", email: Deno.env.get("BREVO_SENDER_EMAIL") ?? "noreply@jobsanytime.net" }, to: [{ email: r.email }], subject: "You can sign in to JobsAnytime now", html, tag: "email_restored" });
        results.push({ email: r.email, via });
      } catch (e) {
        results.push({ email: r.email, error: String(e).slice(0, 200) });
      }
      await new Promise((res) => setTimeout(res, 400));
    }
    await db.rpc("brevo_check_save", { _data: { email_restored: "send", results } });
    return Response.json({ ok: true, n: list.length, sent: results.filter((x) => x.via).length, failed: results.filter((x) => x.error).length });
  }
  // v12: Brevo plan credits + last 2 days of transactional events (counts by event; sign-in code deliveries).
  if (body.brevo_status) {
    const key = Deno.env.get("BREVO_API_KEY") ?? "";
    const h = { accept: "application/json", "api-key": key };
    const acc = await fetch("https://api.brevo.com/v3/account", { headers: h }).then((r) => r.json()).catch((e) => ({ error: String(e) }));
    const since = new Date(Date.now() - 36 * 3600e3).toISOString().slice(0, 10);
    const counts: Record<string, number> = {};
    const hourly: Record<string, number> = {};
    for (let off = 0; off < 5000; off += 2500) {
      const ev = await fetch(`https://api.brevo.com/v3/smtp/statistics/events?limit=2500&offset=${off}&startDate=${since}&endDate=${new Date().toISOString().slice(0, 10)}&sort=desc`, { headers: h }).then((r) => r.json()).catch(() => ({}));
      // deno-lint-ignore no-explicit-any
      const list: any[] = ev?.events ?? [];
      for (const e of list) {
        counts[e.event] = (counts[e.event] ?? 0) + 1;
        if (e.event === "requests") { const k = String(e.date).slice(0, 13); hourly[k] = (hourly[k] ?? 0) + 1; }
      }
      if (list.length < 2500) break;
    }
    // deno-lint-ignore no-explicit-any
    const plan = (acc?.plan ?? []).map((p: any) => ({ type: p.type, credits: p.credits, creditsType: p.creditsType }));
    await db.rpc("brevo_check_save", { _data: { brevo_status: true, plan, counts, hourly } });
    return Response.json({ ok: true });
  }
  // v11: last 4 digits of the WAHA session's own phone number (to tell which number the bot runs on).
  if (body.waha_me) {
    const { data: cfg } = await db.rpc("whatsapp_alerts_config");
    const c = (cfg ?? {}) as { waha_url?: string; session?: string };
    const r = await fetch(`${c.waha_url}/api/sessions/${c.session}/me`, { headers: { accept: "application/json", "X-Api-Key": Deno.env.get("WAHA_API_KEY") ?? "" }, signal: AbortSignal.timeout(20000) });
    const me = await r.json().catch(() => ({}));
    const num = String(me?.id ?? "").split("@")[0].split(":")[0];
    await db.rpc("brevo_check_save", { _data: { waha_me_last4: num.slice(-4), waha_me_len: num.length, status: r.status } });
    return Response.json({ ok: true });
  }
  if (body.waha_groups) {
    const { data: cfg } = await db.rpc("whatsapp_alerts_config");
    const c = (cfg ?? {}) as { waha_url?: string; session?: string };
    const key = Deno.env.get("WAHA_API_KEY") ?? "";
    if (!c.waha_url || !c.session) return Response.json({ ok: false, error: "not configured" }, { status: 500 });
    const get = async (path: string) => {
      const r = await fetch(`${c.waha_url}${path}`, { headers: { accept: "application/json", "X-Api-Key": key }, signal: AbortSignal.timeout(30000) });
      return { status: r.status, body: await r.json().catch(() => null) };
    };
    const me = await get(`/api/sessions/${c.session}/me`);
    // our ids: phone JID and (newer WhatsApp) LID
    const mine_ids = [me.body?.id, me.body?.lid, me.body?.jid].filter(Boolean).map((v) => String(v).split("@")[0].split(":")[0]);
    const myNum = mine_ids[0] ?? "";
    const g = await get(`/api/${c.session}/groups`);
    // deno-lint-ignore no-explicit-any
    const list: any[] = Array.isArray(g.body) ? g.body : Object.values(g.body ?? {});
    const groups = list.map((x) => {
      // deno-lint-ignore no-explicit-any
      const parts: any[] = x.participants ?? x.groupMetadata?.participants ?? [];
      // deno-lint-ignore no-explicit-any
      const mine = parts.find((p: any) => [p.id?._serialized ?? p.id, p.jid, p.lid, p.phoneNumber, p.JID, p.LID].filter(Boolean)
        .some((v) => mine_ids.includes(String(v).split("@")[0].split(":")[0])));
      return {
        id: x.id?._serialized ?? x.id ?? x.JID ?? null,
        name: x.subject ?? x.name ?? x.Name ?? null,
        announce: x.announce ?? x.groupMetadata?.announce ?? x.IsAnnounce ?? null,
        restrict: x.restrict ?? x.groupMetadata?.restrict ?? null,
        size: parts.length,
        member: !!mine,
        admin: mine ? (mine.admin ?? (mine.isAdmin || mine.isSuperAdmin ? "admin" : null)) : null,
      };
    });
    // deno-lint-ignore no-explicit-any
    const sample = (list[0]?.participants ?? []).slice(0, 2).map((p: any) => Object.keys(p));
    await db.rpc("brevo_check_save", { _data: { waha_groups: groups, me_keys: Object.keys(me.body ?? {}), mine_n: mine_ids.length, sample_keys: sample, status: g.status } });
    return Response.json({ ok: true, n: groups.length });
  }
  return Response.json({ ok: false }, { status: 400 });
});
