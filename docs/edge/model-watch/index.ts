import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Daily check (pg_cron) that the AI models JobsAnytime uses are still available at OpenAI.
// Reads every model in the shared setting (private.app_settings 'ai_models': main + backups for each task)
// plus the embedding model, and asks OpenAI for each one. OpenAI lists a shutdown_date once a model is being retired.
// Emails the admins when a model is gone or shuts down within WARN_DAYS, with what to change. At most once a week
// for the same problem; a new problem emails at once.
const EXTRA = ["text-embedding-3-small"];
const WARN_DAYS = 60;
const ADMINS = ["mukutckb1@gmail.com", "net.anytime@gmail.com"];
const SENDER_EMAIL = Deno.env.get("BREVO_SENDER_EMAIL") ?? "noreply@jobsanytime.net";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function email(subject: string, html: string) {
  const apiKey = Deno.env.get("BREVO_API_KEY");
  if (!apiKey) throw new Error("BREVO_API_KEY missing");
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: "JobsAnytime", email: SENDER_EMAIL }, to: ADMINS.map((email) => ({ email })), subject, htmlContent: html, tags: ["model_watch"] }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}`);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) return json({ ok: false, error: "OPENAI_API_KEY missing" }, 500);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: setting, error: sErr } = await db.rpc("ai_models_setting");
  if (sErr) return json({ ok: false, error: sErr.message }, 500);
  const used = new Map<string, string[]>(); // model -> tasks
  for (const [task, list] of Object.entries((setting ?? {}) as Record<string, unknown>)) {
    for (const m of Array.isArray(list) ? list : []) if (typeof m === "string" && m) used.set(m, [...(used.get(m) ?? []), task]);
  }
  for (const m of EXTRA) used.set(m, [...(used.get(m) ?? []), "embeddings"]);

  const today = new Date().toISOString().slice(0, 10);
  const problems: string[] = [];
  const report: Record<string, string> = {};
  for (const [model, tasks] of used) {
    let r: Response | null = null;
    for (let i = 0; i < 2 && !r?.ok && r?.status !== 404; i++) {
      r = await fetch(`https://api.openai.com/v1/models/${encodeURIComponent(model)}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) }).catch(() => null);
    }
    const where = `used for: ${tasks.join(", ")}`;
    if (!r) { report[model] = "check failed"; continue; } // network trouble: try again tomorrow, no email
    if (r.status === 404) { report[model] = "gone"; problems.push(`${model} is no longer available at OpenAI (${where}).`); continue; }
    if (!r.ok) { report[model] = `check failed ${r.status}`; continue; }
    const d = await r.json().catch(() => ({}));
    const sd = typeof d?.shutdown_date === "string" ? d.shutdown_date.slice(0, 10) : null;
    report[model] = sd ? `shuts down ${sd}` : "ok";
    if (!sd) continue;
    const days = Math.round((Date.parse(sd) - Date.parse(today)) / 86400000);
    if (days <= WARN_DAYS) problems.push(days <= 0 ? `${model} was shut down on ${sd} (${where}).` : `${model} shuts down on ${sd}, in ${days} days (${where}).`);
  }

  const { data: outcome, error } = await db.rpc("model_watch_record", { _problem: problems.join("\n") || null });
  if (error) return json({ ok: false, error: error.message }, 500);
  if (outcome === "alert") {
    await email("Action needed: an AI model JobsAnytime uses is being retired",
      `<p>The daily AI model check found:</p><ul>${problems.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
<p>Each feature has a backup model, so nothing stops when one model goes away. To replace a model, change the list in the database setting <b>ai_models</b> (first model = main, the rest = backups; no code change needed), and the matching model in the n8n "Jobsanytime" workflow (OpenAI Chat Model and its backup).</p>`)
      .catch((e) => console.error("model alert email failed", String(e)));
  }
  return json({ ok: true, outcome, report, problems });
});
