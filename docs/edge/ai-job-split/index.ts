import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { cleanHtml, dropMatching, plain, plainToHtml, SHOMER, textLength } from "./helpers.ts";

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

// Bulk job paste for recruiters: one big box of pasted jobs (even messy notes) -> separate draft job posts.
//   { text, categories? } -> { jobs: [{ title, company_name, description, category_slug, subcategory_slug, employment_type,
//                                       work_arrangement, city, state, salary_min, salary_max, salary_period, notices }], notices }
// Nothing is saved or published here: the recruiter reviews and edits every draft first.
// Signed-in employers/admins, or visitors (strict limit) since the paste box comes before sign-in.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const EMPLOYMENT = ["full_time", "part_time", "temporary", "contract", "internship"];
const ARRANGEMENT = ["on_site", "hybrid", "remote"];
const PERIODS = ["hour", "day", "week", "month", "year"];
const MAX_TEXT = 15000;
// Removes empty lists, and section labels left with nothing under them.
const tidyEmpty = (h: string) => {
  let prev = "";
  while (prev !== h) {
    prev = h;
    h = h.replace(/<(ul|ol)>\s*<\/\1>/g, "").replace(/<p>\s*<\/p>/g, "")
      .replace(/<p><strong>[^<]{1,40}<\/strong><\/p>(?=\s*(<p><strong>[^<]{1,40}<\/strong><\/p>|$))/g, "");
  }
  return h.trim();
};
const MAX_JOBS = 20;
const HOURLY_LIMIT = 60;

type Sub = { slug: string; name: string };
type Cat = { slug: string; name: string; subcategories?: Sub[] };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));
  if (body.action === "ping") return json({ ok: true });

  // Who is calling?
  let userId: string | null = null;
  if (typeof body.self_test_key === "string") {
    const { data: ok } = await admin.rpc("consume_ops_key", { _key: body.self_test_key, _purpose: "ai_test" });
    if (ok !== true) return json({ error: "Not allowed" }, 403);
  } else {
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) {
      const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";
      if (!ip) return json({ error: "Please sign in to use this." }, 401);
      const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`ja-guest-ai:${ip}`));
      const ipHash = [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
      const { data: ok } = await admin.rpc("ai_guest_allow", { _ip_hash: ipHash, _kind: "guest_split" });
      if (ok !== true) return json({ error: "You've used the AI a lot. Sign in to keep going, or try again in a little while." }, 429);
    } else {
      const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", user.id).in("role", ["employer", "admin"]);
      if (!roles?.length) return json({ error: "Only employers and recruiters can use this." }, 403);
      const { data: prof } = await admin.from("profiles").select("suspended").eq("id", user.id).maybeSingle();
      if (prof?.suspended) return json({ error: "Your account is paused, please contact support." }, 403);
      const since = new Date(Date.now() - 3600_000).toISOString();
      const { count } = await admin.from("ai_usage").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
      if ((count ?? 0) >= HOURLY_LIMIT) return json({ error: "You've used the AI a lot this hour. Please try again a little later." }, 429);
      userId = user.id;
    }
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (text.length < 40) return json({ error: "Paste at least one job (a few lines)." }, 400);
  if (text.length > MAX_TEXT) return json({ error: `That's a lot at once. Please paste up to ${MAX_TEXT.toLocaleString("en-US")} characters (about ${MAX_JOBS} jobs) at a time.` }, 400);
  const categories: Cat[] = Array.isArray(body.categories) ? body.categories.slice(0, 80) : [];
  const catList = categories.map((c) => `${c.slug} (${c.name}): ${(c.subcategories ?? []).slice(0, 30).map((s) => s.slug).join(", ")}`).join("\n");

  const openaiKey = Deno.env.get("OPENAI_API_KEY");
  const routerKey = Deno.env.get("OPENROUTER_API_KEY");
  if (!openaiKey && !routerKey) return json({ error: "The AI isn't set up yet." }, 503);
  const endpoint = openaiKey ? "https://api.openai.com/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
  const models = (Deno.env.get("AI_MODEL") ? [Deno.env.get("AI_MODEL")!] : await aiModels("split")).map((m) => (openaiKey || m.includes("/") ? m : `openai/${m}`));

  const system = `You split a recruiter's pasted text into separate job posts for JobsAnytime, a job board for Jewish communities across America.
The text may hold one or many jobs, in any format (lists, WhatsApp messages, messy notes). Find EVERY separate job (max ${MAX_JOBS}); never merge two jobs and never split one job into two. Ignore anything that isn't a job.
Return ONLY JSON: {"jobs":[...], "notices":[...]} where each job is:
title (role name only, professional and gender-neutral, max 60 chars),
company_name (the hiring company if the text names it, else null; never invent one),
description (HTML using only <p>, <strong>, <ul>, <li>: a 1-2 sentence overview from stated facts, then <p><strong>Key Responsibilities:</strong></p><ul>…</ul> only duties stated, <p><strong>Requirements:</strong></p><ul>…</ul> only if stated, <p><strong>Schedule &amp; Pay:</strong></p><ul>…</ul> and <p><strong>Benefits:</strong></p><ul>…</ul> only if stated),
category_slug and subcategory_slug (from the list, or null), employment_type (${EMPLOYMENT.join(", ")} or null), work_arrangement (${ARRANGEMENT.join(", ")} or null),
city, state (2-letter) or null, salary_min, salary_max (numbers or null), salary_period (${PERIODS.join(", ")} or null),
source (the original pasted text of THIS job only, copied word for word, max 1500 chars),
notices (0-3 short, friendly, full sentences about what you changed in THIS job only; never mention other jobs; name each kind of preference removed, e.g. "Removed the age, gender and marital-status preferences to follow fair-hiring laws." Don't mention removed phone numbers, emails or links: that always happens).
Top-level notices: always an empty list.
Rules (same as our single-job writer):
1. Use only facts in the text; never invent pay, benefits, companies or requirements.
2. US fair-hiring law: delete every preference about age, gender, marital/family status, pregnancy, religion or religious observance ("frum", "must be Orthodox"), race, national origin or disability, and say so in that job's notices. Schedule/benefit facts like "closed Shabbos and Yom Tov" stay. Language skills ("Yiddish a plus", "Hebrew speaking", "bilingual") are real job skills: keep them under Requirements, never remove them. "Shomer Shabbos" (any spelling) is the one exception: keep it exactly when the text has it for that job; never add it.
3. 35+ hours/week or "full time" = full_time, under 35 = part_time. One pay number = both min and max.
4. Category by what the person does day to day. Neighborhoods: Boro Park / Williamsburg / Flatbush = city Brooklyn, NY; Monsey = city Monsey, NY; Lakewood = city Lakewood, NJ. Always fill city when a town is named.
5. Never put phone numbers, emails, links, "no agencies" or recruiter instructions in descriptions.
6. Only list changes you actually made. Leave out any section that would be empty.
Category list (slug (name): subcategory slugs):
${catList || "(none provided)"}`;

  let content: string | null = null;
  for (const model of models) {
    const payload = aiParams(model, { temperature: 0.1, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: text }] });
    const res = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${openaiKey ?? routerKey}`, "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(110000) }).catch((e) => { console.error("AI fetch failed", model, String(e)); return null; });
    if (!res) continue;
    if (!res.ok) { console.error("AI error", model, res.status, (await res.text()).slice(0, 300)); continue; }
    content = (await res.json())?.choices?.[0]?.message?.content ?? null;
    if (content) break;
  }
  if (!content) return json({ error: "The AI is busy right now. Please try again." }, 502);
  let out: { jobs?: unknown; notices?: unknown } = {};
  try { out = JSON.parse(content); } catch { return json({ error: "That didn't come out right. Please try again." }, 502); }

  const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const num = (v: unknown) => (typeof v === "number" && isFinite(v) && v >= 0 && v < 10_000_000 ? Math.round(v * 100) / 100 : null);
  const pick = (v: unknown, list: string[]) => (typeof v === "string" && list.includes(v) ? v : null);
  const stripContacts = (h: string) => h.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "").replace(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, "").replace(/https?:\/\/[^\s<]+/g, "");
  const notes = (v: unknown, n: number) => (Array.isArray(v) ? v : []).filter((x: unknown) => typeof x === "string" && x.trim()).map((x: string) => x.trim().replace(/<[^>]*>/g, "").slice(0, 200)).slice(0, n);
  const keptShomer = SHOMER.test(text);
  // A fair-hiring note is only true when the job's own text had such a preference.
  const BIAS = /\b(young|old(er)?|age[sd]?|under \d\d|over \d\d|\d\d\s*-\s*\d\d\s*(yrs|years)? old|male|female|wom[ae]n|m[ae]n|girls?|boys?|ladies|lady|gentlem[ae]n|guys?|married|single|kallah|bochur\w*|mother|moms?|frum|orthodox|religious|chassid\w*|chasid\w*|yeshivish|heimish|litvish|jewish|christian|catholic|muslim|race|white|black|hispanic|israeli|american|citizen|pregnan\w*|disabilit\w*|healthy)\b/i;
  const CITIES: [RegExp, string, string][] = [[/\blakewood\b/i, "Lakewood", "NJ"], [/\bmonsey\b/i, "Monsey", "NY"], [/\b(boro ?park|borough park|williamsburg|flatbush|crown heights|midwood|marine park)\b/i, "Brooklyn", "NY"], [/\bpassaic\b/i, "Passaic", "NJ"], [/\bteaneck\b/i, "Teaneck", "NJ"], [/\bspring valley\b/i, "Spring Valley", "NY"], [/\bfive towns\b|\blawrence\b|\bcedarhurst\b|\bwoodmere\b/i, "Lawrence", "NY"], [/\bkiryas joel\b/i, "Kiryas Joel", "NY"]];

  const jobs = (Array.isArray(out.jobs) ? out.jobs : []).slice(0, MAX_JOBS).map((raw: Record<string, unknown>) => {
    const cat = categories.find((c) => c.slug === raw?.category_slug);
    const sub = cat?.subcategories?.find((s) => s.slug === raw?.subcategory_slug);
    let min = num(raw?.salary_min), max = num(raw?.salary_max);
    if (min !== null && max === null) max = min;
    if (max !== null && min === null) min = max;
    if (min !== null && max !== null && min > max) [min, max] = [max, min];
    const period = min !== null ? pick(raw?.salary_period, PERIODS) : null;
    let desc = typeof raw?.description === "string" ? cleanHtml(stripContacts(plainToHtml(raw.description))) : "";
    // Shomer Shabbos: never added. If the paste never says it, remove it; if it does, keep it only where the AI kept it for that job.
    // Per job: keep it only when this job's own original text says it (and the whole paste really does).
    const src = typeof raw?.source === "string" ? raw.source : "";
    const srcNoShomer = src.replace(new RegExp(SHOMER.source, "gi"), "");
    let city = str(raw?.city, 80);
    let state = typeof raw?.state === "string" && /^[A-Za-z]{2}$/.test(raw.state.trim()) ? raw.state.trim().toUpperCase() : null;
    if (!city) { const hit = CITIES.find(([re]) => re.test(src)); if (hit && (!state || state === hit[2])) { city = hit[1]; state = hit[2]; } }
    const ownShomer = keptShomer && SHOMER.test(src);
    if (desc) desc = tidyEmpty(ownShomer ? desc : dropMatching(desc, (t) => SHOMER.test(t))).slice(0, 10000);
    const finalText = plain(desc).toLowerCase();
    const jn = notes(raw?.notices, 3).filter((n: string) => {
      if (!/remov|left out|took out|deleted|dropped|changed|replaced/i.test(n)) return true;
      const q = [...n.matchAll(/["“”'‘’]([^"“”'‘’]{3,80})["“”'‘’]/g)].map((m) => m[1].trim().toLowerCase());
      return !q.some((x) => finalText.includes(x));
    }).filter((n: string) => !(keptShomer && SHOMER.test(n)))
      .filter((n: string) => !/\b(first|second|third|fourth|fifth|other|next|previous|\d+(st|nd|rd|th))\s+(job|post|listing)s?\b|\b(job|post)\s*#?\d/i.test(n))
      .filter((n: string) => !/\b(contact|phone|e-?mail|link|url)s?\b/i.test(n) || /fair|age|gender|religio|marital/i.test(n))
      .filter((n: string) => !/fair[- ]hiring|preference|age|gender|marital|religio/i.test(n) || !src || BIAS.test(srcNoShomer))
      .map((n: string) => n.replace(/\s*\b(per|as per|according to) (the |our )?rules\b/gi, "").replace(/\s+\./g, "."));
    return {
      title: str(raw?.title, 120), company_name: str(raw?.company_name, 120),
      description: desc && textLength(desc) >= 20 ? desc : null,
      category_slug: cat?.slug ?? null, subcategory_slug: sub?.slug ?? null,
      employment_type: pick(raw?.employment_type, EMPLOYMENT), work_arrangement: pick(raw?.work_arrangement, ARRANGEMENT),
      city, state,
      salary_min: period ? min : null, salary_max: period ? max : null, salary_period: period, notices: jn,
    };
  }).filter((j: { title: string | null }) => j.title);

  if (!jobs.length) return json({ error: "We couldn't find a job in that text. Please paste the job details." }, 422);
  if (userId) await admin.from("ai_usage").insert({ user_id: userId, kind: "job_split" });
  return json({ jobs, notices: [] });
});
