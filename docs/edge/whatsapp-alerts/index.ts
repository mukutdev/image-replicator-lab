import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// WhatsApp job alerts to job seekers who turned "Also send on WhatsApp" on (C20 sender, Dec 14).
//   cron (every 10 min, POST {"action":"send"})  -> whatsapp_alert_batch -> WAHA sendText to each phone, 3 s apart.
//     Never on Shabbos: only Sun–Thu 8 AM–9 PM and Fri 8 AM–1 PM New York time (the queue keeps 3 days).
//   WAHA webhook (POST ?token=..., event "message") -> a private chat saying STOP turns WhatsApp alerts off for that number.
//   {"action":"setup", "key": <one-time ops key>} -> adds this function as a second WAHA webhook (keeps the n8n one).
//   Dec 21 (Aron, paid): approval bot for Ariella. cron every 2 min POST {"action":"approval_send"} -> approval_bot_todo ->
//     WhatsApp to her with the job + "reply 1 approve / 2 reject". Her replies (only her number) -> approval_bot_answer -> reply back.
//     Settings: private.app_settings 'approval_bot' {enabled, phone, groups_for_free}; logic + checks in the database (docs/sql/2026-12-21_approval_bot.sql).
// Secrets: WAHA_API_KEY (set by Mukut). Settings: private.app_settings 'whatsapp_alerts' {waha_url, session, token}.
const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function sendWindowOpen(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" })
    .formatToParts(d).map((x) => [x.type, x.value]));
  const h = Number(p.hour) + Number(p.minute) / 60;
  if (["Sun", "Mon", "Tue", "Wed", "Thu"].includes(p.weekday)) return h >= 8 && h < 21;
  if (p.weekday === "Fri") return h >= 8 && h < 13;
  return false;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const { data: cfg } = await db.rpc("whatsapp_alerts_config");
  const c = (cfg ?? {}) as { waha_url?: string; session?: string; token?: string };
  const wahaKey = Deno.env.get("WAHA_API_KEY");
  if (!c.waha_url || !c.session) return json({ ok: false, error: "not configured" }, 500);
  const waha = (path: string, init: RequestInit = {}) => fetch(`${c.waha_url}${path}`, {
    ...init, headers: { "Content-Type": "application/json", accept: "application/json", "X-Api-Key": wahaKey ?? "", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(20000),
  });
  const url = new URL(req.url);
  const body = await req.json().catch(() => ({}));

  // ---- Incoming WhatsApp message (WAHA webhook) ----
  if (url.searchParams.has("token")) {
    if (!c.token || url.searchParams.get("token") !== c.token) return json({ ok: false }, 403);
    const p = body?.payload ?? {};
    const from = String(p.from ?? "");
    if (body?.event === "message" && !p.fromMe && wahaKey) {
      const handled = await approvalReply(db, waha, c.session!, p).catch((e) => { console.error("approval", String(e)); return false; });
      if (handled) return json({ ok: true, approval: true });
    }
    const text = String(p.body ?? "").trim().toUpperCase().replace(/[^A-Z]/g, "");
    if (body?.event === "message" && !p.fromMe && from.endsWith("@c.us") && ["STOP", "UNSUBSCRIBE", "STOPALERTS"].includes(text)) {
      const phone = "+" + from.replace(/@c\.us$/, "").replace(/\D/g, "");
      const { data: stopped, error } = await db.rpc("whatsapp_alert_stop", { _phone: phone });
      if (error) { console.error("stop", error.message); return json({ ok: false }, 500); }
      if (wahaKey) {
        await waha("/api/sendText", { method: "POST", body: JSON.stringify({ session: c.session, chatId: from,
          text: "You won't get job alerts on WhatsApp anymore. You can turn them back on any time under Job alerts on jobsanytime.net." }) }).catch(() => null);
      }
      return json({ ok: true, stopped });
    }
    return json({ ok: true, ignored: true });
  }

  if (!wahaKey) return json({ ok: false, error: "WAHA_API_KEY secret missing" }, 500);

  // ---- One-time: add this function as a second webhook on the WAHA session ----
  if (body?.action === "setup") {
    const { data: ok } = await db.rpc("consume_ops_key", { _key: String(body.key ?? ""), _purpose: "whatsapp_alerts_setup" });
    if (ok !== true) return json({ ok: false }, 403);
    const s = await waha(`/api/sessions/${c.session}`);
    if (!s.ok) return json({ ok: false, step: "get", status: s.status }, 502);
    const sess = await s.json();
    const config = sess?.config ?? {};
    const hooks: { url: string; events: string[] }[] = Array.isArray(config.webhooks) ? config.webhooks : [];
    const mine = `${URL_}/functions/v1/whatsapp-alerts?token=${c.token}`;
    const base = (u: string) => u.split("?")[0];
    if (hooks.some((h) => base(h.url) === base(mine))) return json({ ok: true, already: true, webhooks: hooks.length });
    const next = { ...config, webhooks: [...hooks, { url: mine, events: ["message"] }] };
    const put = await waha(`/api/sessions/${c.session}`, { method: "PUT", body: JSON.stringify({ name: c.session, config: next }) });
    return json({ ok: put.ok, status: put.status, webhooks: next.webhooks.length });
  }

  // ---- Send queued alerts ----
  if (body?.action === "send") {
    // Dec 16 (Aron): one rule for all WhatsApp senders, incl. Yom Tov and Erev Yom Tov (private.whatsapp_send_open); local rule if the check fails.
    const { data: open, error: openErr } = await db.rpc("whatsapp_send_open");
    if (openErr ? !sendWindowOpen() : open !== true) return json({ ok: true, sent: 0, reason: "outside sending hours" });
    const { data: rows, error } = await db.rpc("whatsapp_alert_batch", { _limit: 30 });
    if (error) return json({ ok: false, error: error.message }, 500);
    let sent = 0; const failed: number[] = [];
    for (const r of (rows ?? []) as { queue_id: number; phone: string; job_title: string; job_slug: string; company: string | null; location: string | null; pay: string | null }[]) {
      const digits = String(r.phone ?? "").replace(/\D/g, "");
      if (!digits) continue;
      const line = [r.job_title, r.company, r.location, r.pay].filter((x) => x && String(x).trim()).join(" · ");
      const text = `New job for you: ${line}\nhttps://jobsanytime.net/jobs/${r.job_slug}\n\nReply STOP to stop job alerts.`;
      const res = await waha("/api/sendText", { method: "POST", body: JSON.stringify({ session: c.session, chatId: `${digits}@c.us`, text }) }).catch(() => null);
      if (res?.ok) sent++; else { failed.push(r.queue_id); console.error("send failed", r.queue_id, res?.status); }
      await sleep(3000);
    }
    if (failed.length) await db.rpc("whatsapp_alert_unsend", { _ids: failed }); // try again next run
    return json({ ok: true, sent, failed: failed.length });
  }

  // ---- Approval bot: announce new jobs waiting for approval to Ariella ----
  if (body?.action === "approval_send") {
    const { data: bc } = await db.rpc("approval_bot_config");
    const conf = (bc ?? {}) as { enabled?: boolean; phone?: string };
    if (!conf.enabled || !conf.phone) return json({ ok: true, sent: 0, reason: "off" });
    const { data: todo, error } = await db.rpc("approval_bot_todo", { _limit: 5 });  // empty outside sending hours
    if (error) return json({ ok: false, error: error.message }, 500);
    let sent = 0;
    for (const j of (todo ?? []) as Job[]) {
      const res = await waha("/api/sendText", { method: "POST", body: JSON.stringify({ session: c.session, chatId: `${conf.phone}@c.us`, text: approvalText(j) }) }).catch(() => null);
      const out = res?.ok ? await res.json().catch(() => null) : null;
      if (!res?.ok) { console.error("approval send failed", j.id, res?.status); continue; }
      const id = msgId(out);
      if (id) await db.rpc("approval_bot_save_msg", { _job: j.id, _msg: id });
      sent++;
      await sleep(1500);
    }
    return json({ ok: true, sent });
  }

  return json({ ok: false, error: "unknown action" }, 400);
});

type Job = { id: string; title: string; slug: string; city: string | null; state: string | null; post_type: string; paid_at: string | null;
  salary_min: number | null; salary_max: number | null; salary_period: string | null; commission_only: boolean | null; company: string | null };

const money = (n: number) => `$${Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
function approvalText(j: Job) {
  const where = [j.city, j.state].filter((x) => x && String(x).trim()).join(", ");
  const pay = j.commission_only ? "Commission only"
    : j.salary_min != null || j.salary_max != null
      ? [j.salary_min, j.salary_max].filter((x) => x != null).map((x) => money(x as number)).filter((v, i, a) => a.indexOf(v) === i).join(" – ") + (j.salary_period ? ` / ${j.salary_period}` : "")
      : "";
  const post = j.post_type === "free" ? "Free post" : j.post_type === "featured" ? "Paid: Advanced" : "Paid: Blast";
  return [
    "🔔 New job waiting for approval",
    `*${j.title}*`,
    [j.company, where].filter(Boolean).join(" · "),
    pay,
    post,
    `Preview: https://jobsanytime.net/jobs/${j.slug}`,
    "",
    "Reply *1* to approve ✅, *2* to reject ❌ or *3* to hold ⏸️",
    "(If several jobs are waiting, swipe-reply on this message.)",
  ].filter((l, i) => l !== "" || i === 6).join("\n");
}

// deno-lint-ignore no-explicit-any
function msgId(m: any): string {
  const v = m?.id?._serialized ?? m?.id?.id ?? m?.key?.id ?? m?.id ?? m?._data?.id?._serialized ?? "";
  return typeof v === "string" ? v : "";
}

// Only Ariella's own number counts. Newer WhatsApp may show a private chat as "<lid>@lid", so that is resolved to the phone.
// deno-lint-ignore no-explicit-any
async function approvalReply(db: any, waha: (p: string, i?: RequestInit) => Promise<Response>, session: string, p: any): Promise<boolean> {
  const { data: bc } = await db.rpc("approval_bot_config");
  const conf = (bc ?? {}) as { enabled?: boolean; phone?: string };
  if (!conf.enabled || !conf.phone) return false;
  const from = String(p.from ?? "");
  if (!from || from.endsWith("@g.us") || from.includes("broadcast")) return false;
  const digits = (v: unknown) => String(v ?? "").split("@")[0].split(":")[0].replace(/\D/g, "");
  let phone = from.endsWith("@c.us") || from.endsWith("@s.whatsapp.net") ? digits(from) : "";
  if (!phone) {
    const alt = p._data?.key?.senderPn ?? p._data?.key?.remoteJidAlt ?? p._data?.Info?.SenderAlt ?? p._data?.Info?.Sender;
    if (alt && !String(alt).includes("@lid")) phone = digits(alt);
  }
  if (!phone && from.endsWith("@lid")) {
    const r = await waha(`/api/${session}/lids/${encodeURIComponent(from)}`).catch(() => null);
    const l = r?.ok ? await r.json().catch(() => null) : null;
    if (l?.pn) phone = digits(l.pn);
  }
  if (phone !== conf.phone) return false;
  const text = String(p.body ?? "").trim();
  if (!text) return true;
  const quoted = String(p.replyTo?.id ?? p.replyTo ?? p._data?.quotedStanzaID ?? p._data?.message?.extendedTextMessage?.contextInfo?.stanzaId
    ?? p._data?.Message?.extendedTextMessage?.contextInfo?.stanzaID ?? "");
  const { data: ans, error } = await db.rpc("approval_bot_answer", { _quoted: quoted && quoted !== "[object Object]" ? quoted : null, _text: text });
  const reply = error ? "Sorry, something went wrong. Please use the admin page for this job." : String(ans?.reply ?? "");
  if (error) console.error("approval answer", error.message);
  if (reply) {
    const res = await waha("/api/sendText", { method: "POST", body: JSON.stringify({ session, chatId: from, text: reply }) }).catch(() => null);
    const out = res?.ok ? await res.json().catch(() => null) : null;
    const id = msgId(out);
    if (id && ans?.job_id) await db.rpc("approval_bot_save_msg", { _job: ans.job_id, _msg: id });
  }
  return true;
}
