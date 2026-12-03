import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// B10 "Ask JobsAnytime" chat assistant (visitors + signed-in users).
//   { messages: [{ role: "user" | "assistant", content }] } -> { answer, jobs: [{ title, slug, city, state, featured }], left }
// Answers only about JobsAnytime (help/FAQ + live prices) and suggests live jobs (search by keywords the AI picks).
// Off unless feature switch chat_assistant is on. Limits: 20 messages per visitor per day, 1,500 a day site-wide.
// Same AI keys as the other AI functions (OPENAI_API_KEY or OPENROUTER_API_KEY, AI_MODEL optional).
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const PER_VISITOR_DAY = 20, SITE_DAY = 1500, MAX_MSG = 500, MAX_TURNS = 8;
const money = (c: number) => `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`;

// Copy of the public help answers (src/lib/help-faqs.ts) + how the site works. Keep short: it is sent with every message.
const SITE_FACTS = `JobsAnytime is a job board for Jewish communities across America (NY/NJ area and more). Job seekers search and apply free; employers pay to post.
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
  const models = (Deno.env.get("AI_MODEL") ? [Deno.env.get("AI_MODEL")!] : ["gpt-4.1-mini", "gpt-5-mini"]).map((m) => (openaiKey || m.includes("/") ? m : `openai/${m}`));

  // Live prices (list prices) so answers match Admin -> Pricing.
  const { data: prices } = await admin.from("price_settings").select("label, cents, kind, note").in("kind", ["post", "pack", "plan"]).gte("cents", 100).order("sort_order");
  const priceText = (prices ?? []).map((p) => `${p.label}: ${money(p.cents)}${p.kind === "plan" ? " a month" : ""}${p.note ? ` (${p.note})` : ""}`).join("; ");

  const system = `You are the JobsAnytime website assistant. Be warm, short (max 4 sentences) and practical. Answer ONLY about JobsAnytime and job searching/hiring on it.
Facts you may use (never invent others):
${SITE_FACTS}
Prices: ${priceText || "see the Pricing page"}.
Rules: Don't give legal, immigration, medical or financial advice. Don't ask for or repeat personal details (phone, email, ID). Don't promise jobs or outcomes. If you don't know, say so and point to the Help page. Never mention AI models or how you were built.
If the person is looking for work, set job_query to 1-4 search keywords (role and/or town, e.g. "bookkeeper lakewood"); the website shows matching live jobs under your answer, so never list or invent specific jobs yourself. Otherwise job_query is null.
Reply ONLY as JSON: {"answer": "...", "job_query": "..." | null}`;

  let content: string | null = null;
  for (const model of models) {
    const payload: Record<string, unknown> = { model, temperature: 0.3, max_tokens: 400, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, ...turns] };
    if (/gpt-5|\bo\d/.test(model)) { payload.reasoning_effort = "minimal"; delete payload.temperature; delete payload.max_tokens; payload.max_completion_tokens = 600; }
    const res = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${openaiKey ?? routerKey}`, "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(30000) }).catch((e) => { console.error("AI fetch failed", model, String(e)); return null; });
    if (!res) continue;
    if (!res.ok) { console.error("AI error", model, res.status, (await res.text()).slice(0, 300)); continue; }
    content = (await res.json())?.choices?.[0]?.message?.content ?? null;
    if (content) break;
  }
  if (!content) return json({ error: "The assistant is busy right now. Please try again." }, 502);
  let out: { answer?: unknown; job_query?: unknown } = {};
  try { out = JSON.parse(content); } catch { out = { answer: content }; }
  const answer = typeof out.answer === "string" && out.answer.trim() ? out.answer.trim().replace(/<[^>]*>/g, "").slice(0, 1200) : "Sorry, I didn't catch that. Could you ask another way?";
  const q = typeof out.job_query === "string" ? out.job_query.replace(/[^\p{L}\p{N}\s-]/gu, " ").trim().slice(0, 80) : "";
  let jobs: unknown[] = [];
  if (q) {
    const { data } = await admin.rpc("assistant_job_search", { _q: q, _limit: 3 });
    jobs = Array.isArray(data) ? data : [];
  }
  await admin.from("assistant_usage").insert({ visitor_hash: visitor, user_id: user?.id ?? null });
  return json({ answer, jobs, left: Math.max(PER_VISITOR_DAY - (mine ?? 0) - 1, 0) });
});
