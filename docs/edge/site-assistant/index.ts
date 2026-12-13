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

// B10 "Ask JobsAnytime" chat assistant (visitors + signed-in users).
//   { messages: [{ role: "user" | "assistant", content }] } -> { answer, jobs: [{ title, slug, city, state, featured }], left }
// Answers only about JobsAnytime (help/FAQ) and suggests live jobs (search by keywords the AI picks).
// v2 (Dec 10): never quotes prices. Any price question gets PRICE_ANSWER word for word (Aron's text) + a link to the posting page.
// v3 (Dec 10, E45): answers also use the best-matching help articles (knowledge base) and returns links to them.
// Off unless feature switch chat_assistant is on. Limits: 20 messages per visitor per day, 1,500 a day site-wide.
// Same AI keys as the other AI functions (OPENAI_API_KEY or OPENROUTER_API_KEY, AI_MODEL optional).
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const PER_VISITOR_DAY = 20, SITE_DAY = 1500, MAX_MSG = 500, MAX_TURNS = 8;
// Aron's exact text (Dec 10). Do not reword.
const PRICE_ANSWER = `Posting a job on JobsAnytime starts free. Your post goes live on JobsAnytime.net for 30 days, in front of candidates who are searching right now — no card, no catch.

But the employers who actually hire don't stop there. A Blast post puts your job where our candidates really look:

• Sent on WhatsApp to 30,000+ job seekers across NY & NJ
• Featured in the weekly email blast and instant job alerts
• 150 AI interview credits — our AI prescreens candidates before you ever pick up the phone
• Every applicant tracked in one clean dashboard — or synced straight to your own ATS
• Live for 30 days

And 10% of every paid post goes to TorahAnytime — your hiring does a mitzvah too.

Your next hire is already on JobsAnytime. The only question is whether they see your job today — or your competitor's. Post it free, or Blast it and watch the applications come in.`;
const PRICE_LINK = { to: "/post-a-job", label: "See posting options" };

// Copy of the public help answers (src/lib/help-faqs.ts) + how the site works. Keep short: it is sent with every message.
const SITE_FACTS = `JobsAnytime is a job board for Jewish communities across America (NY/NJ area and more). Job seekers search and apply free. Posting a job starts free; employers can choose paid options for more reach.
Job seekers: create a free account, upload a resume, get job matches (Strong / Good / Potential, based on work history, skills, location and chosen job fields), job alerts by email (instant or daily), save jobs, track applications (Applied, Reviewed, Interview, Hired or Not a fit). "Let employers find me" shows employers your first name, last initial, headline, city, skills and work history; full name, resume and contact details are shared only when you apply or reply. Some employers use short AI interviews (written, voice or video) after you apply. There is a free resume builder.
Employers: complete a company profile, then Post new job. Jobs are reviewed by our team, usually within a few hours, and stay live 30 days. Payments use secure checkout; receipts are in Billing. Employers can see applicants, message them, find candidates, and invite team members. Packs of posts never expire. Monthly plans can be canceled any time.
Safety: keep conversations on JobsAnytime; never send payment details or passwords in messages.
Help: the Help page (/help) has guides; contact support from the Help page.`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));

  const { data: sw } = await admin.from("feature_switches").select("enabled").eq("key", "chat_assistant").maybeSingle();
  if (sw?.enabled !== true) return json({ error: "The assistant is off right now." }, 503);

  // Who: signed-in user, else the visitor's IP (hashed, never stored raw).
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
  const { data: { user } } = await userClient.auth.getUser().catch(() => ({ data: { user: null } }));
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";
  if (!user && !ip) return json({ error: "Please sign in to use the assistant." }, 401);
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`ja-assistant:${user?.id ?? ip}`));
  const visitor = [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const dayAgo = new Date(Date.now() - 86400_000).toISOString();
  const [{ count: mine }, { count: all }] = await Promise.all([
    admin.from("assistant_usage").select("id", { count: "exact", head: true }).eq("visitor_hash", visitor).gte("created_at", dayAgo),
    admin.from("assistant_usage").select("id", { count: "exact", head: true }).gte("created_at", dayAgo),
  ]);
  if ((mine ?? 0) >= PER_VISITOR_DAY) return json({ error: "You've reached today's limit for the assistant. Please try again tomorrow, or visit the Help page." }, 429);
  if ((all ?? 0) >= SITE_DAY) return json({ error: "The assistant is busy right now. Please visit the Help page or try again later." }, 429);

  const turns = (Array.isArray(body.messages) ? body.messages : []).slice(-MAX_TURNS)
    .filter((m: { role?: unknown; content?: unknown }) => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string" && m.content.trim())
    .map((m: { role: string; content: string }) => ({ role: m.role, content: m.content.trim().slice(0, MAX_MSG) }));
  if (!turns.length || turns[turns.length - 1].role !== "user") return json({ error: "Please type a question." }, 400);

  const openaiKey = Deno.env.get("OPENAI_API_KEY");
  const routerKey = Deno.env.get("OPENROUTER_API_KEY");
  if (!openaiKey && !routerKey) return json({ error: "The assistant isn't set up yet." }, 503);
  const endpoint = openaiKey ? "https://api.openai.com/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
  const models = (Deno.env.get("AI_MODEL") ? [Deno.env.get("AI_MODEL")!] : await aiModels("assistant")).map((m) => (openaiKey || m.includes("/") ? m : `openai/${m}`));

  // Knowledge base: up to 3 articles matching the question, used as facts and shown as links under the answer.
  const lastQ = turns[turns.length - 1].content;
  const { data: hits } = await admin.rpc("search_help_articles", { _q: lastQ, _limit: 3 });
  const slugs = (Array.isArray(hits) ? hits : []).map((h: { slug: string }) => h.slug);
  const { data: arts } = slugs.length ? await admin.from("help_articles").select("slug, title, body").in("slug", slugs) : { data: [] };
  const articles = slugs.map((s: string) => (arts ?? []).find((a: { slug: string }) => a.slug === s)).filter(Boolean) as { slug: string; title: string; body: string }[];
  const articleText = articles.map((a) => `### ${a.title}\n${a.body.slice(0, 1500)}`).join("\n\n");

  const system = `You are the JobsAnytime website assistant. Be warm, short (max 4 sentences) and practical. Answer ONLY about JobsAnytime and job searching/hiring on it.
Facts you may use (never invent others):
${SITE_FACTS}
${articleText ? `Help articles (most relevant first):\n${articleText}\n` : ""}Prices: you never quote any price, amount or plan cost. If the question is about prices, cost, fees, plans, packs, credits or paying in any way, set about_prices to true (the website then shows the official answer and a link to the posting page, where prices are shown). Otherwise about_prices is false.
Rules: Don't give legal, immigration, medical or financial advice. Don't ask for or repeat personal details (phone, email, ID). Don't promise jobs or outcomes. If you don't know, say so and point to the Help page. Never mention AI models or how you were built.
If the person is looking for work, set job_query to 1-4 search keywords (role and/or town, e.g. "bookkeeper lakewood"); the website shows matching live jobs under your answer, so never list or invent specific jobs yourself. Otherwise job_query is null.
Reply ONLY as JSON: {"answer": "...", "job_query": "..." | null, "about_prices": true | false}`;

  let content: string | null = null;
  for (const model of models) {
    const payload = aiParams(model, { temperature: 0.3, max_tokens: 400, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, ...turns] });
    const res = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${openaiKey ?? routerKey}`, "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(30000) }).catch((e) => { console.error("AI fetch failed", model, String(e)); return null; });
    if (!res) continue;
    if (!res.ok) { console.error("AI error", model, res.status, (await res.text()).slice(0, 300)); continue; }
    content = (await res.json())?.choices?.[0]?.message?.content ?? null;
    if (content) break;
  }
  if (!content) return json({ error: "The assistant is busy right now. Please try again." }, 502);
  let out: { answer?: unknown; job_query?: unknown; about_prices?: unknown } = {};
  try { out = JSON.parse(content); } catch { out = { answer: content }; }
  let answer = typeof out.answer === "string" && out.answer.trim() ? out.answer.trim().replace(/<[^>]*>/g, "").slice(0, 1200) : "Sorry, I didn't catch that. Could you ask another way?";
  // Never a price from the model: price questions (or any $ amount slipping through) get the official text.
  const priceAnswer = out.about_prices === true || (/\$\s?\d/.test(answer) && /post|plan|pack|blast|bomb|advanced|featured|credit|pric|cost|fee|pay to/i.test(answer));
  if (priceAnswer) answer = PRICE_ANSWER;
  const q = !priceAnswer && typeof out.job_query === "string" ? out.job_query.replace(/[^\p{L}\p{N}\s-]/gu, " ").trim().slice(0, 80) : "";
  let jobs: unknown[] = [];
  if (q) {
    const { data } = await admin.rpc("assistant_job_search", { _q: q, _limit: 3 });
    jobs = Array.isArray(data) ? data : [];
  }
  await admin.from("assistant_usage").insert({ visitor_hash: visitor, user_id: user?.id ?? null });
  return json({ answer, jobs, link: priceAnswer ? PRICE_LINK : null, articles: articles.map((a) => ({ slug: a.slug, title: a.title })), left: Math.max(PER_VISITOR_DAY - (mine ?? 0) - 1, 0) });
});
