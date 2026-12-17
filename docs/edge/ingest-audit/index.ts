import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Dec 17 (Mukut: "we need to make sure every single job posted accurately").
// Runs every 10 minutes (pg_cron). For every WhatsApp message the import heard about (5 min – 2 days old, not checked yet),
// AI counts the separate job positions in the message and compares with the jobs saved on the site from it.
// Missing jobs and failed saves (ingest_failures) are emailed to the admins in one email per run, with the message text,
// so nothing is lost silently. Read-only on jobs; it never creates or changes a job.
const ADMINS = ["mukutckb1@gmail.com", "net.anytime@gmail.com"];
const SENDER_EMAIL = Deno.env.get("BREVO_SENDER_EMAIL") ?? "noreply@jobsanytime.net";
const AI_FALLBACK = ["gpt-6-luna", "gpt-6.1-terra"];
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function aiModels(): Promise<string[]> {
  try {
    const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const r = await fetch(`${url}/rest/v1/rpc/ai_model_chain`, { method: "POST", headers: { apikey: key!, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ _task: "filing" }), signal: AbortSignal.timeout(3000) });
    const m = r.ok ? await r.json() : null;
    if (Array.isArray(m) && m.length && m.every((x) => typeof x === "string" && x)) return m;
  } catch { /* built-in list */ }
  return AI_FALLBACK;
}

/** How many separate job positions the message advertises (null when the AI can't answer). */
async function countJobs(text: string): Promise<{ count: number; titles: string[] } | null> {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key || !text.trim()) return null;
  const system = `You check a WhatsApp message from a job group. Count the separate job positions it advertises (each role/town combination is one job; a role repeated for 2 openings at the same place is one job). Messages that are not job ads (greetings, questions, "who is hiring?", resumes from job seekers) have 0.
Return ONLY JSON: {"count":number,"titles":[string]}`;
  for (const model of await aiModels()) {
    const body: Record<string, unknown> = { model, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: text.slice(0, 6000) }] };
    if (/^(openai\/)?gpt-4/.test(model)) body.temperature = 0; else body.reasoning_effort = "none";
    const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(45000) }).catch(() => null);
    if (!r?.ok) continue;
    try {
      const out = JSON.parse((await r.json())?.choices?.[0]?.message?.content ?? "{}");
      const n = Number(out?.count);
      if (Number.isInteger(n) && n >= 0 && n < 50) return { count: n, titles: Array.isArray(out?.titles) ? out.titles.map(String).slice(0, 20) : [] };
    } catch { /* next model */ }
  }
  return null;
}

async function email(subject: string, html: string) {
  const apiKey = Deno.env.get("BREVO_API_KEY");
  if (!apiKey) throw new Error("BREVO_API_KEY missing");
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: "JobsAnytime", email: SENDER_EMAIL }, to: ADMINS.map((e) => ({ email: e })), subject, htmlContent: html, tags: ["ingest_audit"] }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}`);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const problems: string[] = [];

  // 1) Messages: jobs in the message vs jobs saved.
  const { data: todo, error } = await db.rpc("ingest_audit_todo", { _limit: 15 });
  if (error) return json({ ok: false, error: error.message }, 500);
  let checked = 0;
  for (const m of (todo ?? []) as { message_id: string; group_id: string | null; body: string | null; saved: number; saved_titles: string[] | null }[]) {
    const text = (m.body ?? "").trim();
    const ai = text ? await countJobs(text) : null;
    if (text && !ai) continue; // AI not reachable: try again next run
    const expected = ai?.count ?? 0;
    const saved = m.saved ?? 0;
    let problem: string | null = null;
    if (expected > saved) {
      problem = `${expected - saved} of ${expected} job(s) missing`;
      problems.push(`<li><b>${esc(problem)}</b> (saved: ${saved}${m.saved_titles?.length ? ` — ${esc(m.saved_titles.join(", "))}` : ""})${ai?.titles.length ? `<br>Jobs in the message: ${esc(ai.titles.join(", "))}` : ""}<br><pre style="white-space:pre-wrap;background:#F1F5F9;padding:8px;border-radius:6px;font-size:13px;">${esc(text.slice(0, 1500))}</pre></li>`);
    }
    await db.rpc("ingest_audit_mark", { _message_id: m.message_id, _expected: expected, _saved: saved, _problem: problem });
    checked++;
  }

  // 2) Saves the site refused (listed once each).
  const { data: fails } = await db.rpc("ingest_failures_open");
  const failRows = (fails ?? []) as { id: number; title: string | null; error: string; body: string | null; message_id: string | null }[];
  const seen = new Set<string>();
  for (const f of failRows) {
    const k = `${f.message_id}|${f.title}|${f.error}`;
    if (seen.has(k)) continue;
    seen.add(k);
    problems.push(`<li><b>Could not save “${esc(f.title ?? "untitled")}”</b>: ${esc(f.error)}${f.body ? `<br><pre style="white-space:pre-wrap;background:#F1F5F9;padding:8px;border-radius:6px;font-size:13px;">${esc(f.body.slice(0, 1500))}</pre>` : ""}</li>`);
  }
  if (failRows.length) await db.rpc("ingest_failures_mark", { _ids: failRows.map((f) => f.id) });

  if (problems.length) {
    await email(`Check needed: ${problems.length} WhatsApp job post${problems.length === 1 ? "" : "s"} not fully on the website`,
      `<p>The automatic check compared the jobs in these WhatsApp messages with the jobs saved on jobsanytime.net:</p><ul>${problems.join("")}</ul>
<p>To fix: post the missing job in Admin → Jobs (or Post a job), or forward the message to the group again. Reply to Mukut if the same problem repeats.</p>`)
      .catch((e) => console.error("audit email failed", String(e)));
  }
  return json({ ok: true, checked, problems: problems.length });
});
