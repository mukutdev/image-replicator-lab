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
//   v9 Dec 24 (free): alert opt-in code "JA 1234" -> whatsapp_optin_confirm; AI edit of a held job (approval_bot_answer returns edit -> aiEdit -> approval_bot_propose_edit).
//   v6 Dec 24 (paid): concierge posting. Ariella's message starting with POST -> AI (ai-job-split) -> find/create account -> concierge_post (docs/sql/2026-12-24_concierge.sql).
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
    // Dec 24: alert opt-in. A private chat sending "JA 1234" (the code shown under Job alerts) turns WhatsApp alerts on.
    const optin = String(p.body ?? "").trim().match(/^\*?JA[\s\-#:]*([0-9]{4})\*?\s*$/i);
    if (body?.event === "message" && !p.fromMe && optin && !from.endsWith("@g.us") && !from.includes("broadcast") && wahaKey) {
      const phone = await senderPhone(waha, c.session!, p);
      const { data: res, error } = await db.rpc("whatsapp_optin_confirm", { _phone: phone, _code: optin[1] });
      if (error) console.error("optin", error.message);
      const reply = error ? "Sorry, something went wrong. Please try again in a minute." : String(res?.reply ?? "");
      if (reply) await waha("/api/sendText", { method: "POST", body: JSON.stringify({ session: c.session, chatId: from, text: reply }) }).catch(() => null);
      return json({ ok: true, optin: !!res?.ok });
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
    const conf = (bc ?? {}) as { enabled?: boolean; phone?: string; concierge_phones?: string[] };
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

// Sender's phone (digits). Newer WhatsApp may show a private chat as "<lid>@lid", so that is resolved to the phone.
// deno-lint-ignore no-explicit-any
async function senderPhone(waha: (p: string, i?: RequestInit) => Promise<Response>, session: string, p: any): Promise<string> {
  const from = String(p.from ?? "");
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
  return phone;
}

// Only Ariella's own number counts. Newer WhatsApp may show a private chat as "<lid>@lid", so that is resolved to the phone.
// deno-lint-ignore no-explicit-any
async function approvalReply(db: any, waha: (p: string, i?: RequestInit) => Promise<Response>, session: string, p: any): Promise<boolean> {
  const { data: bc } = await db.rpc("approval_bot_config");
  const conf = (bc ?? {}) as { enabled?: boolean; phone?: string; concierge_phones?: string[] };
  if (!conf.enabled || !conf.phone) return false;
  const from = String(p.from ?? "");
  if (!from || from.endsWith("@g.us") || from.includes("broadcast")) return false;
  const phone = await senderPhone(waha, session, p);
  // Extra numbers (approval_bot.concierge_phones) may only send concierge POSTs, never answer approvals.
  const conciergeOnly = phone !== conf.phone && (conf.concierge_phones ?? []).includes(phone);
  if (phone !== conf.phone && !conciergeOnly) return false;
  const text = String(p.body ?? "").trim();
  if (!text) return true;
  if (conciergeOnly && !/^\s*\*?(post|concierge)\b/i.test(text)) return false;
  // Dec 24 (paid): concierge posting. A message starting with POST = a job to publish for an employer.
  if (/^\s*\*?(post|concierge)\b/i.test(text)) {
    const send = (t: string) => waha("/api/sendText", { method: "POST", body: JSON.stringify({ session, chatId: from, text: t }) }).catch(() => null);
    // Answer the webhook now (the AI can take a minute); the work carries on in the background.
    // deno-lint-ignore no-explicit-any
    const rt = (globalThis as any).EdgeRuntime;
    const work = concierge(db, text).then(send).catch((e) => { console.error("concierge", String(e)); return send("❌ Something went wrong. Please try again, or post it from the admin site."); });
    if (rt?.waitUntil) rt.waitUntil(work); else await work;
    return true;
  }
  const quoted = String(p.replyTo?.id ?? p.replyTo ?? p._data?.quotedStanzaID ?? p._data?.message?.extendedTextMessage?.contextInfo?.stanzaId
    ?? p._data?.Message?.extendedTextMessage?.contextInfo?.stanzaID ?? "");
  const { data: ans, error } = await db.rpc("approval_bot_answer", { _quoted: quoted && quoted !== "[object Object]" ? quoted : null, _text: text });
  if (!error && ans?.edit && ans?.job_id) {
    // Dec 24: Ariella texted a change for a held job -> AI proposes it -> she confirms with 1.
    const send = (t: string) => waha("/api/sendText", { method: "POST", body: JSON.stringify({ session, chatId: from, text: t }) }).catch(() => null);
    // deno-lint-ignore no-explicit-any
    const rt = (globalThis as any).EdgeRuntime;
    const work = (async () => {
      const patch = await aiEdit(ans.job, String(ans.edit));
      if (!patch) return send("Sorry, the AI couldn't make that change. Please try again, or fix it on the admin page.");
      const { data: pr, error: perr } = await db.rpc("approval_bot_propose_edit", { _job: ans.job_id, _patch: patch });
      if (perr) { console.error("propose", perr.message); return send("Sorry, something went wrong. Please fix it on the admin page."); }
      const res = await send(String(pr?.reply ?? ""));
      const out = res?.ok ? await res.json().catch(() => null) : null;
      const id = msgId(out);
      if (id) await db.rpc("approval_bot_save_msg", { _job: ans.job_id, _msg: id });
    })().catch((e) => { console.error("ai edit", String(e)); });
    if (rt?.waitUntil) rt.waitUntil(work); else await work;
    return true;
  }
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

// ---- Concierge posting (Dec 24) ----
const SITE = "https://jobsanytime.net";
const CONCIERGE_HELP = `To post a job for an employer, send:

POST
Email: boss@company.com
Company: Company name (optional)
Plan: Agency 1 month / Premium 1 month / Monthly 1 month / Blast / Advanced / Bombard / Free
Paid: 450 (optional)
(then paste the job)`;

function conciergeParse(text: string) {
  const field = (name: string) => text.match(new RegExp(`^\\s*\\*?${name}\\*?\\s*[:\\-]\\s*(.+)$`, "im"))?.[1]?.trim() ?? "";
  const email = (field("e-?mail").match(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0] ?? "").toLowerCase();
  const company = field("company").slice(0, 120);
  const plan = field("plan").slice(0, 60);
  const monthsM = plan.match(/(\d{1,2})\s*(months?|mos?)\b/i);
  const months = monthsM ? Math.min(12, Math.max(1, Number(monthsM[1]))) : null;
  const paidRaw = field("paid").replace(/[$,\s]/g, "");
  const paid = /^\d+(\.\d{1,2})?$/.test(paidRaw) ? Math.round(Number(paidRaw) * 100) : null;
  const job = text.split("\n")
    .filter((l, i) => !(i === 0 && /^\s*\*?(post|concierge)\b/i.test(l) && l.trim().length < 20))
    .filter((l) => !/^\s*\*?(e-?mail|company|plan|paid)\*?\s*[:\-]/i.test(l))
    .join("\n").replace(/^\s*\*?(post|concierge)\*?\s*[:\-]?\s*/i, "").trim();
  return { email, company, plan, months, paid, job };
}

// deno-lint-ignore no-explicit-any
async function concierge(db: any, text: string): Promise<string> {
  const c = conciergeParse(text);
  if (!c.email) return `❌ I need the employer's email.\n\n${CONCIERGE_HELP}`;
  if (c.job.length < 40) return `❌ Please paste the full job under the details.\n\n${CONCIERGE_HELP}`;

  // 1) AI: job text -> clean job fields (same AI as the bulk paste box).
  const { data: key, error: kerr } = await db.rpc("mint_ops_key", { _purpose: "ai_test" });
  if (kerr || !key) { console.error("mint", kerr?.message); return "❌ Couldn't start the AI. Please try again."; }
  const { data: tree } = await db.rpc("category_tree");
  // deno-lint-ignore no-explicit-any
  const categories = (Array.isArray(tree) ? tree : []).map((x: any) => ({ slug: x.slug, name: x.name,
    // deno-lint-ignore no-explicit-any
    subcategories: (x.subcategories ?? []).map((y: any) => ({ slug: y.slug, name: y.name })) }));
  const r = await fetch(`${URL_}/functions/v1/ai-job-split`, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE}`, apikey: SERVICE },
    body: JSON.stringify({ text: c.job, categories, self_test_key: key }), signal: AbortSignal.timeout(130000),
  }).catch(() => null);
  const ai = r ? await r.json().catch(() => null) : null;
  // deno-lint-ignore no-explicit-any
  const jobs: any[] = Array.isArray(ai?.jobs) ? ai.jobs.slice(0, 5) : [];
  if (!jobs.length) return `❌ ${ai?.error ?? "The AI couldn't read the job. Please try again."}`;

  // 2) Find or create the employer's account (one account per email, never a duplicate).
  const { data: prof } = await db.from("profiles").select("id").eq("email", c.email).maybeSingle();
  let userId: string | null = prof?.id ?? null;
  let newAccount = false;
  if (!userId) {
    const { data: created, error } = await db.auth.admin.createUser({ email: c.email, email_confirm: true, user_metadata: { created_by: "concierge" } });
    if (error || !created?.user) {
      console.error("createUser", error?.message);
      return `❌ Couldn't create an account for ${c.email}.`;
    }
    userId = created.user.id;
    newAccount = true;
  }
  const { data: roles } = await db.from("user_roles").select("role").eq("user_id", userId);
  // deno-lint-ignore no-explicit-any
  if (!(roles ?? []).some((x: any) => x.role === "employer")) {
    const { error: rerr } = await db.from("user_roles").insert({ user_id: userId, role: "employer" });
    if (rerr) console.error("role", rerr.message);
  }

  // 3) Post each job (the plan is given once, with the first job).
  const lines: string[] = [];
  // deno-lint-ignore no-explicit-any
  let last: any = null;
  for (let i = 0; i < jobs.length; i++) {
    const { data, error } = await db.rpc("concierge_post", {
      _user: userId, _email: c.email, _company: c.company || null, _plan: c.plan || null,
      _months: i === 0 ? c.months : null, _paid_cents: i === 0 ? c.paid : null, _job: jobs[i], _raw: text,
    });
    if (error) { lines.push(`❌ ${jobs[i]?.title ?? "Job"}: ${error.message}`); continue; }
    last = data;
    lines.push(`✅ ${data.title}\n${SITE}/jobs/${data.slug}`);
  }
  if (!last) return lines.join("\n\n");
  const fmt = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });
  const how = last.post_type === "plan"
    ? `Plan: ${last.plan ?? "monthly"}${last.plan_until ? ` until ${fmt(last.plan_until)}` : ""}. Plan jobs go to the WhatsApp groups with the daily plan post.`
    : last.post_type === "free" ? "Free post (website only)." : "It goes to the WhatsApp groups now.";
  return [
    `Posted for *${last.company}* (${c.email})${newAccount ? " · new account" : last.new_company ? " · new company" : ""}:`,
    "", ...lines, "", how,
    `They'll get an email that the job is live; they sign in with ${c.email} (email code).`,
  ].join("\n");
}

// ---- AI edit of a held job (Dec 24) ----
// deno-lint-ignore no-explicit-any
async function aiEdit(job: any, instruction: string): Promise<Record<string, unknown> | null> {
  const openaiKey = Deno.env.get("OPENAI_API_KEY");
  const routerKey = Deno.env.get("OPENROUTER_API_KEY");
  if (!openaiKey && !routerKey) return null;
  const endpoint = openaiKey ? "https://api.openai.com/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
  let models = ["gpt-6-luna", "gpt-6.1-terra"];
  try {
    const r = await fetch(`${URL_}/rest/v1/rpc/ai_model_chain`, { method: "POST", headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" }, body: JSON.stringify({ _task: "default" }), signal: AbortSignal.timeout(3000) });
    const m = r.ok ? await r.json() : null;
    if (Array.isArray(m) && m.length && m.every((x) => typeof x === "string" && x)) models = m;
  } catch { /* built-in list */ }
  models = models.map((m) => (openaiKey || m.includes("/") ? m : `openai/${m}`));
  const system = `You edit a job post for an admin. Apply ONLY the change the admin asks for; never invent facts.
Return JSON with ONLY the fields that change, from: title, description (HTML using only <p>, <strong>, <ul>, <li>; return the whole updated description), city, state (2-letter), salary_min (number), salary_max (number), salary_period (hour|day|week|month|year), hide_salary (boolean), employment_type (full_time|part_time|temporary|contract|internship), work_arrangement (on_site|hybrid|remote).
Never put phone numbers, emails or links in the description. If the request is unclear, return {}.`;
  for (const model of models) {
    const b: Record<string, unknown> = { model, response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: `Job:\n${JSON.stringify(job)}\n\nChange: ${instruction}` }] };
    if (/^(openai\/)?gpt-4/.test(model)) b.temperature = 0.1; else b.reasoning_effort = "none";
    const res = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${openaiKey ?? routerKey}`, "Content-Type": "application/json" }, body: JSON.stringify(b), signal: AbortSignal.timeout(90000) }).catch(() => null);
    if (!res?.ok) { console.error("ai edit model", model, res?.status); continue; }
    const content = (await res.json().catch(() => null))?.choices?.[0]?.message?.content;
    try { const out = JSON.parse(content ?? ""); if (out && typeof out === "object" && !Array.isArray(out)) return out; } catch { /* next model */ }
  }
  return null;
}
