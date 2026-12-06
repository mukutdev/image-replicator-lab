import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { button, esc, layout } from "./email.ts";

// Weekly jobs email: once a week every job seeker (accounts + confirmed alert emails) gets that week's paid jobs,
// Featured first. Free posts are never included. Started by pg_cron (private.run_weekly_email) with a one-time key.
//   { action: "send", key }            the weekly send (once per week; a second call that week does nothing)
//   { action: "test", key, to }        one copy to one address, not recorded as the weekly send
// v7 (Dec 6, Aron pain points #10/#1): job seekers who applied in the last 30 days also get a short "Your week" box
// (applications this week, how many employers viewed, interviews) — from public.weekly_email_seeker_stats().
const SITE = (Deno.env.get("SITE_URL") ?? "https://jobsanytime.mukutdev.site").replace(/\/$/, "");
const SENDER_EMAIL = Deno.env.get("BREVO_SENDER_EMAIL") ?? "noreply@jobsanytime.ai";
const FONT = "'Figtree','Segoe UI',Helvetica,Arial,sans-serif";
const BATCH = 500;
const BATCH_PERSONAL = 40; // personalised copies carry their own HTML, so smaller batches

type Stats = { applied_7d: number; viewed_7d: number; interviews: number; active: number };

const money = (n: number) => n >= 1000 ? `$${Math.round(n / 100) / 10}K`.replace(".0K", "K") : `$${Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
// deno-lint-ignore no-explicit-any
function pay(j: any): string {
  if (j.hide_salary || j.salary_min == null) return "";
  const per = j.salary_period ? ` / ${j.salary_period}` : "";
  const fmt = (v: number) => (j.salary_period === "year" ? money(v) : `$${Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 })}`);
  return j.salary_max != null && Number(j.salary_max) !== Number(j.salary_min) ? `${fmt(j.salary_min)} – ${fmt(j.salary_max)}${per}` : `${fmt(j.salary_min)}${per}`;
}
// deno-lint-ignore no-explicit-any
function card(j: any, featured: boolean): string {
  const where = [j.city, j.state].filter(Boolean).join(", ") + (j.work_arrangement === "remote" ? " · Remote" : j.work_arrangement === "hybrid" ? " · Hybrid" : "");
  const p = pay(j);
  const box = featured ? "border:2px solid #2563EB;background:#F5F8FF;" : "border:1px solid #E5E9F0;";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:12px 0 0;${box}border-radius:12px;">
  <tr><td style="padding:14px 16px;font-family:${FONT};">
    ${featured ? `<div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#2563EB;padding-bottom:4px;">Featured</div>` : ""}
    <a href="${esc(`${SITE}/jobs/${j.slug}`)}" target="_blank" style="font-size:16px;font-weight:700;color:#0F172A;text-decoration:none;">${esc(j.title)}</a>
    <div style="font-size:14px;color:#475569;padding-top:4px;">${esc(j.employer ?? "")}${where ? ` · ${esc(where)}` : ""}</div>
    ${p ? `<div style="font-size:14px;color:#0F172A;font-weight:600;padding-top:4px;">${esc(p)}</div>` : ""}
  </td></tr></table>`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** The personal "Your week" box (numbers only; no job names, so nothing private if forwarded). */
function weekBox(s: Stats): string {
  const parts: string[] = [];
  if (s.applied_7d > 0) parts.push(`You applied to ${plural(s.applied_7d, "job", "jobs")}`);
  if (s.viewed_7d > 0) parts.push(`${plural(s.viewed_7d, "employer", "employers")} viewed your application${s.viewed_7d === 1 ? "" : "s"}`);
  if (s.interviews > 0) parts.push(`${plural(s.interviews, "application is", "applications are")} at the interview stage`);
  if (!parts.length && s.active > 0) parts.push(`${plural(s.active, "application is", "applications are")} still open with employers`);
  if (!parts.length) return "";
  const cheer = s.interviews > 0 ? "Good luck with your interview — you've got this." : "Every application gets you closer. Keep your profile up to date so employers can find you.";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0;background:#F0FDF4;border:1px solid #BBF7D0;border-radius:12px;">
  <tr><td style="padding:14px 16px;font-family:${FONT};font-size:15px;line-height:23px;color:#14532D;">
    <div style="font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;padding-bottom:4px;">Your week</div>
    ${esc(parts.join(" · "))}.<br><span style="color:#166534;">${esc(cheer)}</span>
    <div style="padding-top:6px;"><a href="${esc(`${SITE}/candidate/applications`)}" target="_blank" style="color:#166534;font-weight:600;">See your applications</a></div>
  </td></tr></table>`;
}

// deno-lint-ignore no-explicit-any
function buildEmail(jobs: any[], stats?: Stats) {
  const featured = jobs.filter((j) => j.featured);
  const rest = jobs.filter((j) => !j.featured);
  const n = jobs.length;
  const section = (title: string, list: string) => `<p style="margin:24px 0 0;font-family:${FONT};font-size:13px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#64748B;">${esc(title)}</p>${list}`;
  const extra = (stats ? weekBox(stats) : "")
    + (featured.length ? section("Featured jobs", featured.map((j) => card(j, true)).join("")) : "")
    + (rest.length ? section(featured.length ? "More new jobs" : "New jobs", rest.map((j) => card(j, false)).join("")) : "");
  // {{params.token}} is filled in per person by Brevo (each person gets their own unsubscribe link).
  const unsub = `${SITE}/weekly-email/unsubscribe?token={{params.token}}`;
  const html = layout({
    site: SITE, preheader: `${n} new job${n === 1 ? "" : "s"} on JobsAnytime this week.`, eyebrow: "This week's jobs",
    title: `${n} new job${n === 1 ? "" : "s"} this week`,
    intro: "Here are the new jobs posted on JobsAnytime this week.", extra,
    action: button("See all jobs", `${SITE}/jobs`),
    note: "Good jobs fill fast: applying early helps.",
    footer: `You&rsquo;re receiving this weekly email because you&rsquo;re a job seeker on JobsAnytime.<br><a href="${unsub}" target="_blank" style="color:#64748B;text-decoration:underline;">Unsubscribe from the weekly email</a>`,
  });
  return { subject: `${n} new job${n === 1 ? "" : "s"} this week on JobsAnytime`, html };
}

async function brevo(apiKey: string, payload: Record<string, unknown>) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "");
  if (action !== "send" && action !== "test") return Response.json({ error: "Unknown action" }, { status: 400 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: ok } = await db.rpc("consume_ops_key", { _key: String(body.key ?? ""), _purpose: "weekly_email" });
  if (ok !== true) return Response.json({ error: "Forbidden" }, { status: 403 });
  const apiKey = Deno.env.get("BREVO_API_KEY");
  if (!apiKey) return Response.json({ error: "BREVO_API_KEY missing" }, { status: 503 });

  // Tests may look back further (1-30 days) so a preview has jobs to show; the weekly send always uses 7 days.
  const days = action === "test" ? Math.min(30, Math.max(1, Number(body.days) || 7)) : 7;
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const { data: jobs, error: jErr } = await db.rpc("weekly_email_jobs", { _since: since, _limit: 40 });
  if (jErr) return Response.json({ error: jErr.message }, { status: 500 });
  const list = Array.isArray(jobs) ? jobs : [];
  const sender = { name: "JobsAnytime", email: SENDER_EMAIL };

  // Personal "Your week" numbers (best-effort: if this read fails, everyone gets the normal email).
  const statsBy = new Map<string, Stats>();
  {
    const { data, error } = await db.rpc("weekly_email_seeker_stats");
    if (error) console.warn("seeker stats", error.message);
    for (const r of (data ?? []) as (Stats & { email: string })[]) statsBy.set(String(r.email).toLowerCase(), r);
  }

  if (action === "test") {
    const to = String(body.to ?? "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return Response.json({ error: "Bad address" }, { status: 400 });
    if (!list.length) return Response.json({ ok: true, jobs: 0, note: "No paid jobs this week, nothing to send" });
    const { subject, html } = buildEmail(list, statsBy.get(to));
    await brevo(apiKey, { sender, subject: `[Test] ${subject}`, htmlContent: html, tags: ["weekly_email_test"],
      messageVersions: [{ to: [{ email: to }], params: { token: "test" } }] });
    return Response.json({ ok: true, jobs: list.length, sent: 1, personal: statsBy.has(to) });
  }

  const { data: runId } = await db.rpc("weekly_email_start", { _test: false });
  if (!runId) return Response.json({ ok: true, skipped: "already sent this week" });
  // deno-lint-ignore no-explicit-any
  const jobIds = list.map((j: any) => j.id);
  if (!list.length) {
    await db.rpc("weekly_email_finish", { _id: runId, _job_ids: [], _recipients: 0, _sent: 0, _error: "no paid jobs this week" });
    return Response.json({ ok: true, jobs: 0, sent: 0 });
  }

  // Everyone, 1,000 rows at a time.
  const people: { email: string; token: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.rpc("weekly_email_recipients").range(from, from + 999);
    if (error) { await db.rpc("weekly_email_finish", { _id: runId, _job_ids: jobIds, _recipients: people.length, _sent: 0, _error: error.message }); return Response.json({ error: error.message }, { status: 500 }); }
    people.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }

  const { subject, html } = buildEmail(list);
  const personal = people.filter((p) => { const s = statsBy.get(p.email.toLowerCase()); return !!s && weekBox(s) !== ""; });
  const plain = people.filter((p) => !personal.includes(p));
  let sent = 0;
  let err: string | null = null;
  for (let i = 0; i < plain.length && !err; i += BATCH) {
    const chunk = plain.slice(i, i + BATCH);
    try {
      await brevo(apiKey, { sender, subject, htmlContent: html, tags: ["weekly_email"],
        messageVersions: chunk.map((p) => ({ to: [{ email: p.email }], params: { token: p.token } })) });
      sent += chunk.length;
    } catch (e) { err = String((e as Error).message ?? e); }
  }
  for (let i = 0; i < personal.length && !err; i += BATCH_PERSONAL) {
    const chunk = personal.slice(i, i + BATCH_PERSONAL);
    try {
      await brevo(apiKey, { sender, subject, htmlContent: html, tags: ["weekly_email", "weekly_email_personal"],
        messageVersions: chunk.map((p) => ({ to: [{ email: p.email }], params: { token: p.token }, htmlContent: buildEmail(list, statsBy.get(p.email.toLowerCase())).html })) });
      sent += chunk.length;
    } catch (e) { err = String((e as Error).message ?? e); }
  }
  await db.rpc("weekly_email_finish", { _id: runId, _job_ids: jobIds, _recipients: people.length, _sent: sent, _error: err });
  return Response.json({ ok: !err, jobs: list.length, recipients: people.length, personal: personal.length, sent, error: err ?? undefined }, { status: err ? 500 : 200 });
});
