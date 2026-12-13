import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// ---- AI models (Dec 13, 2026): one shared setting, private.app_settings 'ai_models', read through ai_model_chain().
// First model = main, the rest = automatic backups. Swap models there; no code change. Built-in list if the setting can't be read.
const AI_FALLBACK = ["gpt-6-luna", "gpt-6.1-terra"];
async function aiModels(task = "default"): Promise<string[]> {
  try {
    const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const r = await fetch(`${url}/rest/v1/rpc/ai_model_chain`, { method: "POST", headers: { apikey: key!, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ _task: task }), signal: AbortSignal.timeout(3000) });
    const m = r.ok ? await r.json() : null;
    if (Array.isArray(m) && m.length && m.every((x) => typeof x === "string" && x)) return m;
  } catch { /* use the built-in list */ }
  return AI_FALLBACK;
}
/** Fits a chat-completions body to the model. gpt-4.x: temperature as given. Newer models: no temperature, max_completion_tokens, reasoning_effort "none" (fast). */
function aiParams(model: string, body: Record<string, unknown>): Record<string, unknown> {
  const b: Record<string, unknown> = { ...body, model };
  if (/^(openai\/)?gpt-4/.test(model)) { delete b.reasoning_effort; return b; }
  delete b.temperature;
  if (b.max_tokens != null) { b.max_completion_tokens = Math.max(Number(b.max_tokens) * 2, 800); delete b.max_tokens; }
  if (b.reasoning_effort == null || b.reasoning_effort === "minimal") b.reasoning_effort = "none";
  return b;
}

// AI Recruit helper. Body: { job_id, request? }
// Turns the employer's plain-language request (plus the job post) into criteria chips and a short outreach message.
// Only the job's own company (or an admin) can call it for that job. Nothing is sent from here; sending is recruit_send in the database.
const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const MAX_PER_HOUR = 60;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
const str = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const htmlToText = (h: string) => String(h ?? "").replace(/<li>/g, "\n- ").replace(/<\/(p|li|ul|ol)>/g, "\n").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\n{3,}/g, "\n\n").trim();

const FAIR = "Fair-hiring rules (always): criteria may only be job-related skills, experience, certifications, availability (days/hours/shifts), pay and location. " +
  "Never keep a criterion about age, gender, pregnancy, family or children, marital status, religion or religious observance (including Shabbos or holidays), " +
  "ethnicity, race, national origin, citizenship, accent, disability, health, appearance or photos. If the request asks for any of these, leave it out of the criteria " +
  "and the message, and list it in plain words under removed. Never invent requirements the employer did not ask for and the job post does not state.";

const SCHEMA = { name: "recruit", strict: true, schema: { type: "object", additionalProperties: false,
  required: ["role", "min_years", "skills", "availability", "pay", "removed", "message"],
  properties: {
    role: { type: "string" },
    min_years: { type: ["number", "null"] },
    skills: { type: "array", items: { type: "string" } },
    availability: { type: ["string", "null"] },
    pay: { type: ["string", "null"] },
    removed: { type: "array", items: { type: "string" } },
    message: { type: "string" },
  } } };

async function chat(system: string, user: string) {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) throw new Error("ai_key_missing");
  let lastErr = "";
  for (const model of await aiModels("recruit")) {
    const body: Record<string, unknown> = {
      model, messages: [{ role: "system", content: system }, { role: "user", content: user }],
      response_format: { type: "json_schema", json_schema: SCHEMA }, max_completion_tokens: 800,
    };
    Object.assign(body, aiParams(model, { ...body, temperature: 0.2 }));
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(body), signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) { lastErr = `${model} ${res.status}`; continue; }
      const data = await res.json();
      return JSON.parse(data?.choices?.[0]?.message?.content ?? "");
    } catch (e) { lastErr = `${model} ${String((e as Error)?.message ?? e).slice(0, 120)}`; }
  }
  throw new Error(lastErr || "ai_failed");
}

const money = (n: number) => "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const input = await req.json().catch(() => ({}));
  const jobId = String(input?.job_id ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(jobId)) return json({ ok: false, error: "bad_job", message: "Pick a job first." }, 400);
  const request = str(input?.request, 500);

  const auth = req.headers.get("Authorization") ?? "";
  const user = createClient(URL_, ANON, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u } = await user.auth.getUser();
  const uid = u?.user?.id;
  if (!uid) return json({ ok: false, error: "not_signed_in", message: "Please sign in again." }, 401);

  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const { data: job } = await db.from("jobs")
    .select("id, company_id, title, description, city, state, work_arrangement, employment_type, salary_min, salary_max, salary_period, hide_salary, status, is_demo, companies(name)")
    .eq("id", jobId).maybeSingle();
  if (!job || job.is_demo) return json({ ok: false, error: "not_found", message: "Job not found." }, 404);
  const [{ data: member }, { data: adminRole }] = await Promise.all([
    db.from("company_members").select("user_id").eq("company_id", job.company_id).eq("user_id", uid).maybeSingle(),
    db.from("user_roles").select("user_id").eq("user_id", uid).eq("role", "admin").maybeSingle(),
  ]);
  if (!member && !adminRole) return json({ ok: false, error: "not_found", message: "Job not found." }, 404);
  if (job.status !== "active") return json({ ok: false, error: "not_live", message: "Only live jobs can be used for outreach." }, 400);

  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db.from("ai_usage").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("kind", "recruit_criteria").gte("created_at", since);
  if ((count ?? 0) >= MAX_PER_HOUR) return json({ ok: false, error: "rate_limited", message: "You've used this a lot this hour. Please try again a bit later." }, 429);

  // deno-lint-ignore no-explicit-any
  const company = (job as any).companies?.name ?? "our company";
  const place = job.work_arrangement === "remote" ? "Remote" : [job.city, job.state].filter(Boolean).join(", ");
  const payKnown = !job.hide_salary && (job.salary_min || job.salary_max);
  const payText = payKnown
    ? `${job.salary_min ? money(Number(job.salary_min)) : ""}${job.salary_min && job.salary_max ? " - " : ""}${job.salary_max ? money(Number(job.salary_max)) : ""}${job.salary_period ? " per " + String(job.salary_period) : ""}`
    : "";

  const system = [
    "You help an employer reach suitable job seekers for one job. Return JSON only.",
    "role: a short job title (max 6 words).",
    "min_years: the minimum years of experience the employer asked for, or that the job post clearly requires; null if neither says so.",
    "skills: up to 6 short job skills or tools that matter most (1-3 words each), from the request first, then the job post.",
    "availability: days, hours or shifts only if stated (e.g. 'Sundays', 'Evenings', 'Part-time'); else null.",
    payKnown ? `pay: use the job's pay "${payText}" unless the employer states different pay; else null.` : "pay: null. The employer chose not to show pay, so never mention pay anywhere.",
    "removed: plain-language list of anything you left out because of the fair-hiring rules; empty if nothing.",
    `message: a friendly outreach note under 300 characters that starts with "Hi {first_name}," (keep {first_name} exactly), names the role and ${company}, gives one reason it could suit them, and ends by inviting them to tap View job & apply. No phone numbers, emails or links. No promises about pay or hiring.`,
    FAIR,
  ].join("\n");
  const userText = [
    `Employer request: ${request || "(none - use the job post)"}`,
    `Job title: ${str(job.title, 120)}`,
    `Company: ${company}`,
    `Location: ${place || "not stated"}`,
    `Type: ${job.employment_type ?? "not stated"}`,
    `Job post:\n${htmlToText(job.description ?? "").slice(0, 4000)}`,
  ].join("\n");

  try {
    const out = await chat(system, userText);
    await db.from("ai_usage").insert({ user_id: uid, kind: "recruit_criteria" });
    const yrs = typeof out?.min_years === "number" && isFinite(out.min_years) ? Math.max(0, Math.min(40, Math.round(out.min_years))) : null;
    const skills = Array.isArray(out?.skills) ? [...new Set(out.skills.map((s: unknown) => str(s, 40)).filter((s: string) => s.length >= 2))].slice(0, 6) : [];
    let message = str(out?.message, 450);
    if (!message.includes("{first_name}")) message = str(`Hi {first_name}, ${message}`, 450);
    return json({
      ok: true,
      criteria: {
        role: str(out?.role, 60) || str(job.title, 60),
        min_years: yrs,
        skills,
        location: place || null,
        availability: out?.availability ? str(out.availability, 60) : null,
        pay: payKnown && out?.pay ? str(out.pay, 60) : null,
      },
      removed: Array.isArray(out?.removed) ? out.removed.map((s: unknown) => str(s, 120)).filter(Boolean).slice(0, 5) : [],
      message,
    });
  } catch (e) {
    console.error("recruit-ai", String((e as Error)?.message ?? e).slice(0, 200));
    return json({ ok: false, error: "failed", message: "The AI helper isn't working right now. You can still pick candidates and write your own message." }, 500);
  }
});
