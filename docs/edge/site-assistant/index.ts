import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// ---- AI models (Dec 13, 2026): one shared setting, private.app_settings 'ai_models', read through ai_model_chain().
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
function aiParams(model: string, body: Record<string, unknown>): Record<string, unknown> {
  const b: Record<string, unknown> = { ...body, model };
  if (/^(openai\/)?gpt-4/.test(model)) { delete b.reasoning_effort; return b; }
  delete b.temperature;
  if (b.max_tokens != null) { b.max_completion_tokens = Math.max(Number(b.max_tokens) * 2, 800); delete b.max_tokens; }
  if (b.reasoning_effort == null || b.reasoning_effort === "minimal") b.reasoning_effort = "none";
  return b;
}

// "Ask JobsAnytime" chat assistant, v16 (Dec 27: up to three answers per question, plan-name routing; v14 two-part answers): approved answers only.
//   { messages: [{ role, content }], page? } -> { answer, link: {to,label}|null, jobs: [...], left, handoff, n }
// The AI only CLASSIFIES the question: it picks the number of one approved answer (public.assistant_answers, edited
// by admins at /admin/assistant) and, for job searches, structured filters. The visitor always gets the approved text
// word for word, its one link, and live job cards from assistant_job_cards. Anything that doesn't match is logged to
// public.assistant_unanswered and handed to a person (support email / WhatsApp). The model never writes the answer.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const PER_VISITOR_DAY = 20, SITE_DAY = 1500, MAX_MSG = 500, MAX_TURNS = 6;
const HANDOFF = "I'm not sure about that one. A person on our team can help — email support@jobsanytime.net or message us on WhatsApp.";
const GREETING = "Hi! I can help with finding a job, applying, resumes, job alerts, posting a job, and plans. What would you like to know?";
const NO_JOBS = "I couldn't find open jobs that match that right now. Browse all jobs, or set a job alert and we'll send new matches as they're posted.";
const JOBS_FOUND = "Here are current openings that match.";
const CATEGORIES = "accounting-bookkeeping-payroll,automotive,beauty-wellness,childcare-babysitting,cleaning-housekeeping,construction-skilled-trades,customer-service-call-center,design-writing-creative,driving-transportation,education-teaching,engineering-architecture,events-entertainment,executive-project-management,food-service-hospitality-catering,healthcare-nursing,home-care-personal-care,hr-recruiting,insurance-banking,jewish-education-religious-services,legal-compliance,marketing-advertising,medical-office-healthcare-support,office-clerical,real-estate-property-management,research-quality-assurance,retail-showroom-sales,sales-business-development,social-services-nonprofit,technology-it-data-ai,warehouse-manufacturing";
const CAT_SET = new Set(CATEGORIES.split(","));
const TYPES = new Set(["full_time", "part_time", "temporary", "contract", "internship"]);
const MODES = new Set(["remote", "hybrid", "on_site"]);
const EXPS = new Set(["entry", "mid", "senior"]);

type Filters = { q?: string; category?: string; location?: string; type?: string; mode?: string; exp?: string; sort?: string };
const clean = (s: unknown, max = 60) => typeof s === "string" ? s.replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
function pickFilters(raw: unknown): Filters | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const f: Filters = {};
  const q = clean(r.q); if (q) f.q = q;
  if (typeof r.category === "string" && CAT_SET.has(r.category)) f.category = r.category;
  const loc = clean(r.location, 40).toLowerCase(); if (loc) f.location = loc;
  if (typeof r.type === "string" && TYPES.has(r.type)) f.type = r.type;
  if (typeof r.mode === "string" && MODES.has(r.mode)) f.mode = r.mode;
  if (typeof r.exp === "string" && EXPS.has(r.exp)) f.exp = r.exp;
  if (r.sort === "pay") f.sort = "pay";
  return Object.keys(f).length ? f : null;
}
/** Plain text only: no markdown or HTML reaches the chat bubble. */
const plain = (s: string) => s.replace(/<[^>]*>/g, "").replace(/\*\*|__|`|^#+\s*/gm, "").trim();

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));

  // Dec 27: independent reads run together (the answer used to wait on each one in turn).
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
  const answersP = admin.from("assistant_answers").select("n, question, answer, link_label, link_to, cards").eq("enabled", true).order("n").then((r) => r); // .then starts it now
  const modelsP = Deno.env.get("AI_MODEL") ? Promise.resolve([Deno.env.get("AI_MODEL")!]) : aiModels("assistant");
  const authz = req.headers.get("Authorization") ?? "";
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const [{ data: sw }, { data: { user } }] = await Promise.all([
    admin.from("feature_switches").select("enabled").eq("key", "chat_assistant").maybeSingle(),
    // A visitor who isn't signed in sends the public key; skip the sign-in lookup for them.
    authz && !(anon && authz.endsWith(anon)) ? userClient.auth.getUser().catch(() => ({ data: { user: null } })) : Promise.resolve({ data: { user: null } }),
  ]);
  if (sw?.enabled !== true) return json({ error: "The assistant is off right now.", handoff: true }, 503);
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";
  if (!user && !ip) return json({ error: "Please sign in to use the assistant.", handoff: true }, 401);
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`ja-assistant:${user?.id ?? ip}`));
  const visitor = [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const dayAgo = new Date(Date.now() - 86400_000).toISOString();
  const [{ count: mine }, { count: all }] = await Promise.all([
    admin.from("assistant_usage").select("id", { count: "exact", head: true }).eq("visitor_hash", visitor).gte("created_at", dayAgo),
    admin.from("assistant_usage").select("id", { count: "exact", head: true }).gte("created_at", dayAgo),
  ]);
  if ((mine ?? 0) >= PER_VISITOR_DAY) return json({ error: "You've used today's questions. For more help, email support@jobsanytime.net or message us on WhatsApp.", limit: true, handoff: true, left: 0 }, 429);
  if ((all ?? 0) >= SITE_DAY) return json({ error: "The assistant is busy right now. Email support@jobsanytime.net or message us on WhatsApp.", handoff: true }, 429);

  const turns = (Array.isArray(body.messages) ? body.messages : []).slice(-MAX_TURNS)
    .filter((m: { role?: unknown; content?: unknown }) => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string" && m.content.trim())
    .map((m: { role: string; content: string }) => ({ role: m.role, content: m.content.trim().slice(0, MAX_MSG) }));
  if (!turns.length || turns[turns.length - 1].role !== "user") return json({ error: "Please type a question." }, 400);
  const lastQ = turns[turns.length - 1].content;
  const page = typeof body.page === "string" ? body.page.slice(0, 120) : null;

  const { data: rows } = await answersP;
  const answers = (rows ?? []) as { n: number; question: string; answer: string; link_label: string | null; link_to: string | null; cards: Filters | null }[];

  const openaiKey = Deno.env.get("OPENAI_API_KEY");
  const routerKey = Deno.env.get("OPENROUTER_API_KEY");
  if (!openaiKey && !routerKey) return json({ error: "The assistant isn't set up yet.", handoff: true }, 503);
  const endpoint = openaiKey ? "https://api.openai.com/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
  const models = (await modelsP).map((m) => (openaiKey || m.includes("/") ? m : `openai/${m}`));

  const system = `You route questions on the JobsAnytime job website (Jewish communities, mostly NY/NJ) to approved answers. You never write answers yourself.
Approved questions (number: question):
${answers.map((a) => `${a.n}: ${a.question}`).join("\n")}

Read the visitor's LAST message (earlier messages are context, e.g. "what about Lakewood?" after a job search).
- kind "answer": the message means the same as one approved question (any wording, typos, any language). Set n to its number. Price, cost, fee or plan-price questions → 36. "What plans do you have", "what are the plan names", "list your plans" → 45. A question about ONE named plan → that plan's own question (Blast 39, Advanced 40, Bombard 41, Employer Monthly 42, Agency 43, Premium 44). If the message asks about two or three different things that each match an approved question (e.g. "how do I apply and can I get alerts?", "difference between Blast, Advanced and Bombard"), set n to an array of those numbers (up to 3), most important first.
- kind "jobs": the person wants to see job openings with details no single approved question covers (e.g. "bookkeeping jobs in Lakewood", "driver jobs", "part time jobs in Monsey"). Fill filters; leave out what they didn't say.
  filters: q = 1-3 role keywords (e.g. "bookkeeper", "driver"), category = one of [${CATEGORIES}] only if clearly that field, location = town/neighborhood in lowercase (e.g. "lakewood", "williamsburg", "monsey", "boro park"), type = full_time|part_time|temporary|contract|internship, mode = remote|hybrid|on_site, exp = entry|mid|senior, sort = "pay" for highest-paying.
  If an approved question fits exactly with nothing extra (e.g. "remote jobs?"), use kind "answer" instead.
- kind "greeting": only a greeting or thanks with no question.
- kind "none": anything else (unclear, off-topic, personal, legal/medical, or no approved question fits). Do not guess a loosely related number.
Reply ONLY as JSON: {"kind": "answer"|"jobs"|"greeting"|"none", "n": number|number[]|null, "filters": {...}|null}`;

  let content: string | null = null;
  for (const model of models) {
    const payload = aiParams(model, { temperature: 0, max_tokens: 200, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, ...turns] });
    const res = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${openaiKey ?? routerKey}`, "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(25000) }).catch((e) => { console.error("AI fetch failed", model, String(e)); return null; });
    if (!res) continue;
    if (!res.ok) { console.error("AI error", model, res.status, (await res.text()).slice(0, 300)); continue; }
    content = (await res.json())?.choices?.[0]?.message?.content ?? null;
    if (content) break;
  }
  if (!content) return json({ error: "The assistant is busy right now. Please try again.", retry: true }, 502);
  let out: { kind?: unknown; n?: unknown; filters?: unknown } = {};
  try { out = JSON.parse(content); } catch { out = {}; }

  const cards = async (f: Filters) => {
    const { data } = await admin.rpc("assistant_job_cards", { _q: f.q ?? null, _category: f.category ?? null, _location: f.location ?? null, _type: f.type ?? null, _mode: f.mode ?? null, _exp: f.exp ?? null, _sort: f.sort ?? null, _limit: 3 });
    return Array.isArray(data) ? data : [];
  };
  const logMiss = (reason: string) => admin.from("assistant_unanswered").insert({ question: lastQ.slice(0, 500), page, reason }).then(() => {}, () => {});

  let answer = HANDOFF, link: { to: string; label: string } | null = null, jobs: unknown[] = [], handoff = false, n: number | null = null;
  // Aron Dec 27 (A4): a two-part question gets both approved answers, each with its link.
  const ns = (Array.isArray(out.n) ? out.n : [out.n]).filter((x): x is number => Number.isInteger(x)).slice(0, 3);
  const hits = out.kind === "answer" ? [...new Set(ns)].map((x) => answers.find((a) => a.n === x)).filter((a): a is typeof answers[number] => !!a) : [];
  const hit = hits[0];
  const extras = hits.slice(1);
  let links: { to: string; label: string }[] = [];
  const filters = out.kind === "jobs" ? pickFilters(out.filters) : null;
  if (hit) {
    n = hit.n;
    answer = plain(hit.answer);
    if (hit.link_to) link = { to: hit.link_to, label: hit.link_label || "Open" };
    if (hit.cards) {
      jobs = await cards(hit.cards);
      if (!jobs.length && hit.cards && Object.keys(hit.cards).length) { answer = NO_JOBS; link = { to: "/candidate/alerts", label: "Set a job alert" }; }
    }
    for (const extra of extras) {
      answer = `${answer}\n\n${plain(extra.answer)}`;
      if (!jobs.length && extra.cards) { jobs = await cards(extra.cards); }
      if (extra.link_to && extra.link_to !== hit.link_to && !links.some((l) => l.to === extra.link_to)) links.push({ to: extra.link_to, label: extra.link_label || "Open" });
    }
    if (n === 100) { handoff = true; await logMiss("catch_all"); }
  } else if (filters) {
    // Keywords AND a category is often too narrow ("bookkeeping" + accounting finds nothing when posts say "bookkeeper").
    // Relax step by step, always keeping the place, job type and work mode the person asked for.
    const tries: Filters[] = [filters];
    if (filters.q && filters.category) tries.push({ ...filters, q: undefined }, { ...filters, category: undefined });
    if (filters.exp) tries.push({ ...filters, exp: undefined, ...(filters.q && filters.category ? { q: undefined } : {}) });
    let used = filters;
    for (const f of tries) { jobs = await cards(f); used = f; if (jobs.length) break; }
    // A link to the same search on the jobs page (location only when it is one of our markets).
    const p = new URLSearchParams();
    if (used.q) p.set("q", used.q);
    if (used.category) p.set("category", used.category);
    if (used.type) p.set("type", used.type);
    if (used.mode) p.set("mode", used.mode);
    if (used.exp) p.set("exp", used.exp);
    if (used.location) {
      const { data: m } = await admin.from("jobs").select("market_slug").ilike("market_slug", `${used.location.replace(/\s+/g, "-")}%`).not("market_slug", "is", null).limit(1);
      if (m?.[0]?.market_slug) p.set("loc", m[0].market_slug); else if (!used.q) p.set("q", used.location);
    }
    if (jobs.length) { answer = JOBS_FOUND; link = { to: `/jobs${p.toString() ? `?${p}` : ""}`, label: "See all matching jobs" }; }
    else { answer = NO_JOBS; link = { to: "/candidate/alerts", label: "Set a job alert" }; await logMiss("no_jobs"); }
  } else if (out.kind === "greeting") {
    answer = GREETING;
  } else {
    handoff = true;
    await logMiss("no_match");
  }

  await admin.from("assistant_usage").insert({ visitor_hash: visitor, user_id: user?.id ?? null });
  links = [...(link ? [link] : []), ...links];
  return json({ answer, link, links, jobs, handoff, n, left: Math.max(PER_VISITOR_DAY - (mine ?? 0) - 1, 0) });
});
