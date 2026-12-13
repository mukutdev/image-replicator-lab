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

// AI job writer: turns an employer's rough description into a structured job draft.
// Signed-in employers/admins only, rate limited, output validated before it is returned.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const EMPLOYMENT = ["full_time", "part_time", "temporary", "contract", "internship"];
const ARRANGEMENT = ["on_site", "hybrid", "remote"];
const PERIODS = ["hour", "day", "week", "month", "year"];
const HOURLY_LIMIT = 60; // writer + rewrites together, per user per hour
const MODES: Record<string, string> = {
  shorten: "Make it noticeably shorter and tighter. Keep EVERY section that exists (overview, responsibilities, requirements, schedule & pay, benefits) and every fact in them; shorten the wording and merge overlapping bullets, but never delete a section or a fact.",
  elaborate: "Turn each short bullet or phrase into a complete, well-written sentence and make the overview read naturally. This is a WORDING change only. Every sentence must be fully supported by the original text. FORBIDDEN additions (examples): conditions like \"based on experience\" or \"performance\"; skills or traits like \"strong customer service skills\" or \"team player\"; extra details like \"on showroom furniture\" or specific equipment; values like \"respecting religious observance\"; marketing words like \"perfect\", \"exciting\", \"dynamic\". If you are unsure whether something was in the text, leave it out.",
  polish: "Fix grammar, spelling and flow and make the tone professional and warm. Keep the same length, structure and every fact with its exact meaning.",
  bullets: "Restructure into short labelled sections (bold label in its own <p>, then a <ul> of concise bullets). Keep a 1-2 sentence overview paragraph first. Same facts, nothing added or removed.",
};

// Only these tags survive, with no attributes. Everything else is removed; text is escaped.
const ALLOWED: Record<string, string> = { p: "p", strong: "strong", b: "strong", em: "em", i: "em", ul: "ul", ol: "ol", li: "li", br: "br" };
const decode = (t: string) => t.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
const escapeText = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function cleanHtml(input: string): string {
  input = input.replace(/\*\*([^*<>]{1,200}?)\*\*/g, "<strong>$1</strong>").replace(/__([^_<>]{1,200}?)__/g, "<strong>$1</strong>");
  const parts = input.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|iframe|object|embed|svg|math|template)[\s\S]*?<\/\1\s*>/gi, "").split(/(<\/?[a-zA-Z][^>]*>)/);
  let out = "";
  for (const part of parts) {
    const m = part.match(/^<(\/?)([a-zA-Z0-9]+)\b[^>]*>$/);
    if (m) {
      const tag = ALLOWED[m[2].toLowerCase()];
      if (!tag) continue;
      out += tag === "br" ? (m[1] ? "" : "<br>") : `<${m[1]}${tag}>`;
    } else {
      out += escapeText(decode(part));
    }
  }
  return out.replace(/<p>\s*<\/p>/g, "").replace(/\n{2,}/g, "\n").trim();
}
const plain = (html: string) => decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const textLength = (html: string) => plain(html).length;

// Drops <li> items and <p> sentences that match a test, then tidies empty lists and orphan section labels.
function dropMatching(html: string, test: (text: string) => boolean): string {
  let out = html.replace(/<li>([\s\S]*?)<\/li>/g, (m, inner: string) => (test(plain(inner)) ? "" : m));
  out = out.replace(/<p>([\s\S]*?)<\/p>/g, (m, inner: string) => {
    if (!test(plain(inner))) return m;
    if (/^\s*<strong>[^<]*<\/strong>\s*$/.test(inner)) return m; // a section label on its own
    const kept = inner.split(/(?<=[.!?])\s+/).filter((s: string) => !test(plain(s)));
    return kept.length ? `<p>${kept.join(" ")}</p>` : "";
  });
  out = out.replace(/<ul>\s*<\/ul>|<ol>\s*<\/ol>/g, "").replace(/<p>\s*<\/p>/g, "");
  // a label followed by another label (or nothing) has lost its content
  out = out.replace(/<p><strong>[^<]{1,40}<\/strong><\/p>(?=\s*(<p><strong>[^<]{1,40}<\/strong><\/p>|$))/g, "");
  return out.trim();
}

// Pay amounts ("$22", "22/hr", "50k a year", "25 per hour"). When the employer hides the salary,
// no amount may appear in the description, or "Hide salary" would not really hide it.
const MONEY = /\$\s?\d|\b\d[\d,.]*\s?k?\s*(dollars\b|usd\b|\/\s?(hr|hour|yr|year|wk|week)\b|per\s+(hour|hr|year|yr|week|month)\b|an\s+hour\b|a\s+year\b)/i;
const stripPay = (html: string) => dropMatching(html, (t) => MONEY.test(t));

// "Shomer Shabbos" (any spelling): never added by the AI on its own, but kept when the employer wrote it.
const SHOMER = /shomer[\s-]*shab\w*/i;
function shomerRule(input: string, html: string): string {
  const written = plain(input).match(SHOMER);
  if (!written) return dropMatching(html, (t) => SHOMER.test(t));
  if (SHOMER.test(plain(html))) return html;
  const word = written[0].replace(/\s+/g, " ");
  const li = `<li>${escapeText(word.charAt(0).toUpperCase() + word.slice(1))}</li>`;
  const req = /(<p><strong>Requirements:?<\/strong><\/p>\s*<ul>)/;
  if (req.test(html)) return html.replace(req, `$1${li}`);
  const section = `<p><strong>Requirements:</strong></p><ul>${li}</ul>`;
  const at = html.search(/<p><strong>(Schedule|Benefits)/);
  return at >= 0 ? html.slice(0, at) + section + html.slice(at) : html + section;
}

// Community town names: the AI sometimes "corrects" them to a better-known lookalike
// (Monsey, NY → Muncie, Indiana). When the employer wrote the town, put their spelling back.
const PLACE_RULE = `Copy every town and neighborhood name exactly as the employer spelled it. Never "correct" it to a different or better-known place (Monsey, NY is NOT Muncie, IN; Lakewood is NJ; Passaic and Teaneck are NJ; Kiryas Joel is NY).`;
const LOOKALIKES: Record<string, { state: string; wrong: string[] }> = {
  "Monsey": { state: "NY", wrong: ["Muncie", "Mounsey", "Monsee", "Monsy", "Monsie", "Muncey"] },
  "Lakewood": { state: "NJ", wrong: ["Lakeland", "Lakeview"] },
  "Passaic": { state: "NJ", wrong: ["Passiac", "Pasaic"] },
  "Teaneck": { state: "NJ", wrong: ["Teanick", "Teaneak"] },
  "Kiryas Joel": { state: "NY", wrong: ["Kiryat Joel", "Kiryas Joe", "Kiryas Yoel"] },
  "Cedarhurst": { state: "NY", wrong: ["Cedarhust"] },
  "Woodmere": { state: "NY", wrong: ["Woodmore"] },
};
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const writtenPlaces = (input: string) => {
  const t = plain(input);
  return Object.keys(LOOKALIKES).filter((p) => new RegExp(`\\b${escRe(p)}\\b`, "i").test(t));
};
function fixPlaces(input: string, html: string): string {
  const t = plain(input);
  let out = html;
  for (const place of writtenPlaces(input)) {
    for (const w of LOOKALIKES[place].wrong) {
      const re = new RegExp(`\\b${escRe(w)}\\b`, "gi");
      if (re.test(t)) continue; // the employer really wrote this name too
      out = out.replace(new RegExp(`\\b${escRe(w)}(,?\\s*(Indiana|IN)\\b)?`, "gi"), place);
    }
  }
  return out;
}
function fixCity(input: string, city: string | null, state: string | null): { city: string | null; state: string | null } {
  if (!city) return { city, state };
  for (const place of writtenPlaces(input)) {
    if (LOOKALIKES[place].wrong.some((w) => w.toLowerCase() === city.toLowerCase())) return { city: place, state: LOOKALIKES[place].state };
  }
  return { city, state };
}

// Old plain-text descriptions ("- " bullets) become simple HTML so the editor can load them.
function plainToHtml(t: string): string {
  if (/<(p|ul|ol|li|strong|em|br)\b/i.test(t)) return t;
  const blocks = t.split(/\n\s*\n/);
  return blocks.map((b) => {
    const lines = b.split("\n").map((l) => l.trim()).filter(Boolean);
    const bullets = lines.filter((l) => /^[-•*]\s+/.test(l));
    const head = lines.filter((l) => !/^[-•*]\s+/.test(l));
    let h = head.map((l) => /:$/.test(l) ? `<p><strong>${escapeText(l)}</strong></p>` : `<p>${escapeText(l)}</p>`).join("");
    if (bullets.length) h += "<ul>" + bullets.map((l) => `<li>${escapeText(l.replace(/^[-•*]\s+/, ""))}</li>`).join("") + "</ul>";
    return h;
  }).join("");
}

type Sub = { slug: string; name: string };
type Cat = { slug: string; name: string; subcategories?: Sub[] };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));
  if (body.action === "ping") return json({ ok: true }); // warms the function when Post a job opens
  const hideSalary = body.hide_salary === true;

  // Who is calling? (A one-time ops key allows JobsAnytime's own self-test.)
  let userId: string | null = null;
  if (typeof body.self_test_key === "string") {
    const { data: ok } = await admin.rpc("consume_ops_key", { _key: body.self_test_key, _purpose: "ai_test" });
    if (ok !== true) return json({ error: "Not allowed" }, 403);
  } else {
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) {
      // Visitors on the public Post a Job form may use the writer + rewrite pills before signing in,
      // limited per visitor (hashed IP) and for all visitors together.
      if (body.action === "improve_experience") return json({ error: "Please sign in again." }, 401);
      const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "";
      if (!ip) return json({ error: "Please sign in to use the AI writer." }, 401);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`ja-guest-ai:${ip}`));
      const ipHash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      const { data: ok } = await admin.rpc("ai_guest_allow", { _ip_hash: ipHash, _kind: body.action === "rewrite" ? "guest_rewrite" : "guest_writer" });
      if (ok !== true) return json({ error: "You've used the AI writer a lot. Sign in to keep using it, or try again in a little while." }, 429);
    } else {
    const allowed = body.action === "improve_experience" ? ["candidate", "employer", "admin"] : ["employer", "admin"];
    const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", user.id).in("role", allowed);
    if (!roles?.length) return json({ error: body.action === "improve_experience" ? "Please sign in as a job seeker to use this." : "Only employers can use the AI job writer." }, 403);
    const { data: prof } = await admin.from("profiles").select("suspended").eq("id", user.id).maybeSingle();
    if (prof?.suspended) return json({ error: "Your account is paused, please contact support." }, 403);
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await admin.from("ai_usage").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
    if ((count ?? 0) >= HOURLY_LIMIT) return json({ error: "You've used the AI writer a lot this hour. Please try again a little later." }, 429);
    userId = user.id;
    }
  }

  const openaiKey = Deno.env.get("OPENAI_API_KEY");
  const routerKey = Deno.env.get("OPENROUTER_API_KEY");
  if (!openaiKey && !routerKey) return json({ error: "The AI writer isn't set up yet." }, 503);
  const endpoint = openaiKey ? "https://api.openai.com/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
  const models = (Deno.env.get("AI_MODEL") ? [Deno.env.get("AI_MODEL")!] : await aiModels("writer")).map((m) => (openaiKey || m.includes("/") ? m : `openai/${m}`));
  const effort = Deno.env.get("AI_REASONING") ?? "minimal"; // fast + cheap; the task needs no deep reasoning

  async function callOnce(model: string, system: string, user: string, jsonMode: boolean, temp = 0.4): Promise<string | null> {
    const payload = aiParams(model, { temperature: temp, reasoning_effort: effort, messages: [{ role: "system", content: system }, { role: "user", content: user }] });
    if (jsonMode) payload.response_format = { type: "json_object" };
    const res = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${openaiKey ?? routerKey}`, "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(30000) }).catch((e) => { console.error("AI fetch failed", model, String(e)); return null; });
    if (!res) return null;
    if (!res.ok) { console.error("AI error", model, res.status, (await res.text()).slice(0, 300)); return null; }
    const out = await res.json();
    return out?.choices?.[0]?.message?.content ?? null;
  }
  async function callAI(system: string, user: string, jsonMode: boolean, temp = 0.4): Promise<string | null> {
    for (const m of models) { const r = await callOnce(m, system, user, jsonMode, temp); if (r) return r; }
    return null;
  }

  // ---- Resume builder: "Improve with AI" for one work-experience entry ----
  if (body.action === "improve_experience") {
    const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
    const jobTitle = clip(body.job_title, 120), company = clip(body.company, 120), dates = clip(body.dates, 60), text = clip(body.text, 2000);
    if (text.length < 10) return json({ error: "Write a sentence about what you did first, then click Improve." }, 400);
    const sys = `You help job seekers improve ONE work-experience entry on their resume.
Rewrite what they wrote as 2-5 strong resume bullet points that start with action verbs, in clear professional English.
STRICT RULES:
- Use ONLY facts they wrote. NEVER add numbers, percentages, team sizes, money, tools, certifications, achievements or duties they did not mention.
- Keep it true to their actual job (e.g. a nurse stays a nurse). If their text is short, improve the wording only; do not pad it with invented details.
- Fix spelling and grammar. No first person ("I"), no fluff words like "dynamic" or "passionate".
- ${PLACE_RULE}
- If something important is missing, you may add ONE short tip for them in "tip" (e.g. "Add how many patients you cared for per shift, if you know it."). Never put guesses into the bullets.
Return ONLY JSON: {"bullets": ["...", "..."], "tip": "..." or null}`;
    const user = `Job title: ${jobTitle || "(not given)"}\nCompany: ${company || "(not given)"}\nDates: ${dates || "(not given)"}\nWhat they wrote:\n${text}`;
    const raw = await callAI(sys, user, true);
    if (!raw) return json({ error: "The AI helper is busy right now. Please try again." }, 502);
    let out: { bullets?: unknown; tip?: unknown } = {};
    try { out = JSON.parse(raw); } catch { return json({ error: "That didn't come out right. Please try again." }, 502); }
    const placeSrc = `${company} ${text}`;
    const bullets = (Array.isArray(out.bullets) ? out.bullets : [])
      .filter((b: unknown) => typeof b === "string" && b.trim())
      .map((b: string) => fixPlaces(placeSrc, b.replace(/<[^>]*>/g, "").replace(/^[-•*\s]+/, "").trim()).slice(0, 300))
      .slice(0, 5);
    if (!bullets.length) return json({ error: "That didn't come out right. Please try again." }, 502);
    const tip = typeof out.tip === "string" && out.tip.trim() ? out.tip.replace(/<[^>]*>/g, "").trim().slice(0, 200) : null;
    if (userId) await admin.from("ai_usage").insert({ user_id: userId, kind: "resume_improve" });
    return json({ bullets, text: bullets.map((b: string) => `• ${b}`).join("\n"), tip });
  }

  const SHOMER_RULE = `"Shomer Shabbos" (any spelling) is the one exception: if the employer wrote it, keep it exactly as they wrote it and do not mention it in notices; if they did not write it, never add it.`;
  const HIDDEN_PAY = `The employer is hiding the salary: write NO pay amounts anywhere in the description (no rates, ranges or dollar figures).`;

  // ---- Rewrite pills: Shorten / Elaborate / Polish / Bullet points ----
  if (body.action === "rewrite") {
    const mode = typeof body.mode === "string" ? body.mode : "";
    if (!MODES[mode]) return json({ error: "Unknown rewrite option." }, 400);
    const src = cleanHtml(plainToHtml(typeof body.html === "string" ? body.html : ""));
    if (textLength(src) < 20) return json({ error: "Write a sentence or two first, then try again." }, 400);
    if (src.length > 12000) return json({ error: "The description is too long to rewrite." }, 400);
    const sys = `You edit job descriptions for JobsAnytime. ${MODES[mode]}
FACTS ARE FIXED: keep every stated fact (pay, schedule, days and hours, benefits, location, tools, languages, requirements) with the same meaning and the same level of detail. Never generalize a specific fact: "Paid time off for Shabbos and Yom Tov" must stay exactly that, not "religious observances". Never add facts that are not in the text. ${PLACE_RULE}
The only things you may remove: requirements about a candidate's age, gender, marital/family status, pregnancy, religion or religious observance, race, national origin or disability. Remove such a requirement completely and do not replace it with anything. Schedule and benefit facts that mention Shabbos or Yom Tov are allowed and must stay. ${SHOMER_RULE}${hideSalary ? `\n${HIDDEN_PAY}` : ""}
Return ONLY the rewritten description as HTML using just these tags: <p>, <strong>, <em>, <ul>, <ol>, <li>. No headings, no links, no attributes, no markdown (never **), no commentary. Keep it gender-neutral.`;
    const raw = mode === "elaborate"
      ? (await callOnce(models[0], sys, src, false, 0)) ?? (await callAI(sys, src, false, 0))
      : await callAI(sys, src, false, 0.2);
    if (!raw) return json({ error: "The AI writer is busy right now. Please try again." }, 502);
    let html = cleanHtml(raw.replace(/^```(html)?\s*/i, "").replace(/```\s*$/, ""));
    if (hideSalary) html = stripPay(html);
    html = fixPlaces(src, shomerRule(src, html));
    if (textLength(html) < 20 || html.length > 10000) return json({ error: "That didn't come out right. Please try again." }, 502);
    if (userId) await admin.from("ai_usage").insert({ user_id: userId, kind: `rewrite_${mode}` });
    return json({ html });
  }

  const description = typeof body.description === "string" ? body.description.trim() : "";
  if (description.length < 20) return json({ error: "Please describe the job in at least a sentence or two." }, 400);
  if (description.length > 4000) return json({ error: "Please keep the description under 4,000 characters." }, 400);
  const categories: Cat[] = Array.isArray(body.categories) ? body.categories.slice(0, 80) : [];
  const catList = categories.map((c) => `${c.slug} (${c.name}): ${(c.subcategories ?? []).slice(0, 30).map((s) => s.slug).join(", ")}`).join("\n");

  const system = `You write clear, professional job listings for JobsAnytime, a job board for Jewish communities across America.
Return ONLY a JSON object with these keys:
title (string: just the role name, professional and gender-neutral, e.g. "Showroom Sales Associate"; no company, location or dashes; max 60 chars),
description (string of HTML using only <p>, <strong>, <em>, <ul>, <li>; structure: <p> with a 1-2 sentence overview built only from stated facts (no claims about environment, culture, motivation or "driving sales"), then <p><strong>Key Responsibilities:</strong></p><ul> one <li> per duty the employer actually stated (1-6; if they stated 2 duties, write 2 bullets — never pad with typical duties)</ul>, <p><strong>Requirements:</strong></p><ul> only requirements they stated (omit this section if none)</ul>, then <p><strong>Schedule &amp; Pay:</strong></p><ul>…</ul> and <p><strong>Benefits:</strong></p><ul>…</ul> only if the employer gave those details; you may bold key skills or tools inside bullets with <strong> — never use markdown like ** or #),
category_slug (one slug from the category list, or null),
subcategory_slug (one slug listed under that category, or null),
alternatives (up to 2 objects {category_slug, subcategory_slug} for other likely categories),
employment_type (one of ${EMPLOYMENT.join(", ")}, or null),
work_arrangement (one of ${ARRANGEMENT.join(", ")}, or null),
city (string or null), state (2-letter US state code or null),
salary_min (number or null), salary_max (number or null), salary_period (one of ${PERIODS.join(", ")}, or null),
notices (array of 0-4 short, friendly sentences telling the employer what you changed and why, e.g. "Removed age, gender and marital-status preferences to follow fair-hiring rules.", "Your text described 2 roles; this post covers the Intake Coordinator. Post the Bookkeeper role separately.", "Removed phone and email: candidates apply through JobsAnytime.", "Left out the 401(k) because it isn't confirmed yet."; empty array if nothing notable).
Rules:
1. Use only facts the employer gave; never invent pay, benefits, company facts, culture/atmosphere claims or requirements. Do not promise pay beyond the stated range (drop phrases like "maybe more").
2. US fair-hiring law: DELETE every preference or requirement about age ("young", "recent grad"), gender ("girl", "guy", "lady", "man"), marital or family status ("married", "single", "no kids"), pregnancy, religion or religious observance ("frum", "must be Orthodox"), race, national origin or disability. (Schedule and benefit facts like "closed on Shabbos and Yom Tov" or "paid time off for Yom Tov" are facts and must stay.) Do not mention removed requirements anywhere, not even reworded, and never replace them with a substitute such as "respect for workplace policies". Whenever you remove anything, say so in notices (e.g. "Removed the religious-observance requirement to follow fair-hiring rules."). Describe the person only by skills, experience, languages and availability. Languages (e.g. Yiddish, Hebrew) are allowed as skills. ${SHOMER_RULE} When the employer wrote it, list it under Requirements.
3. employment_type: first compute weekly hours from the schedule (e.g. Sun-Thu 10 AM-6 PM = 5 days x 8 h = 40 h). 35+ hours/week or "full time" = full_time; under 35 = part_time.
4. If one pay number is given, use it for both min and max. If pay is given in different units (e.g. yearly for full-time and hourly for part-time), use the one matching the employment type you chose. Keep the language simple, warm and professional (no ALL CAPS, no "!!!").
5. Category: choose by what the person will actually DO day to day (their function), not by the employer's industry. Example: an intake coordinator at a home-care agency is office/administrative or medical-office work, not a home health aide.
6. Location: if several locations are mentioned, use the main or first one for city/state (neighborhoods like Boro Park or Williamsburg are in Brooklyn, NY; Monsey is NY; Lakewood is NJ) and mention the others in the overview. ${PLACE_RULE}
7. Leave out anything uncertain or future ("maybe", "possibly", "next year", "we'll discuss") instead of presenting it as a benefit or fact.
8. Never include phone numbers, emails, WhatsApp numbers, links or "no agencies" lines in the description; candidates apply through JobsAnytime. Leave out notes that aren't part of the job (e.g. "test post, do not publish") and say so in notices as a full sentence, e.g. "Left out your note \"test post, do not publish\" because it isn't part of the job." Only list changes you actually made; never claim you removed text that is still in the description.
9. If the text describes more than one role, write the post for the main (first or most detailed) role only and add a notice about the other role(s).${hideSalary ? `\n10. ${HIDDEN_PAY} Still fill salary_min, salary_max and salary_period from the text, and call the section "Schedule:" instead of "Schedule & Pay:".` : ""}
Category list (slug (name): subcategory slugs):
${catList || "(none provided)"}`;

  const content = await callAI(system, description, true, 0.2);
  if (!content) return json({ error: "The AI writer is busy right now. Please try again." }, 502);
  let draft: Record<string, unknown> = {};
  try { draft = JSON.parse(content); } catch { return json({ error: "The AI writer returned something unexpected. Please try again." }, 502); }

  // Validate everything before it reaches the form.
  const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const num = (v: unknown) => (typeof v === "number" && isFinite(v) && v >= 0 && v < 10_000_000 ? Math.round(v * 100) / 100 : null);
  const pick = (v: unknown, list: string[]) => (typeof v === "string" && list.includes(v) ? v : null);
  const findCat = (c: unknown, s: unknown) => {
    const cat = categories.find((x) => x.slug === c);
    if (!cat) return null;
    const sub = (cat.subcategories ?? []).find((x) => x.slug === s);
    return { category_slug: cat.slug, subcategory_slug: sub ? sub.slug : null };
  };
  const main = findCat(draft.category_slug, draft.subcategory_slug);
  const alternatives = (Array.isArray(draft.alternatives) ? draft.alternatives : [])
    .map((a: Record<string, unknown>) => findCat(a?.category_slug, a?.subcategory_slug))
    .filter((a: unknown) => a && (a as { category_slug: string }).category_slug !== main?.category_slug)
    .slice(0, 2);
  let salaryMin = num(draft.salary_min), salaryMax = num(draft.salary_max);
  if (salaryMin !== null && salaryMax === null) salaryMax = salaryMin;
  if (salaryMax !== null && salaryMin === null) salaryMin = salaryMax;
  if (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax) [salaryMin, salaryMax] = [salaryMax, salaryMin];
  const salaryPeriod = salaryMin !== null ? pick(draft.salary_period, PERIODS) : null;
  const state = typeof draft.state === "string" && /^[A-Za-z]{2}$/.test(draft.state.trim()) ? draft.state.trim().toUpperCase() : null;
  const place = fixCity(description, str(draft.city, 80), state);
  const rawDesc = typeof draft.description === "string" ? draft.description : "";
  const stripContacts = (h: string) => h
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "")
    .replace(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, "")
    .replace(/https?:\/\/[^\s<]+/g, "");
  let desc = rawDesc ? cleanHtml(stripContacts(plainToHtml(rawDesc))) : null;
  if (desc && hideSalary) desc = stripPay(desc);
  if (desc) desc = fixPlaces(description, shomerRule(description, desc)).slice(0, 10000);

  const keptShomer = SHOMER.test(description);
  // A notice that names text as removed/changed while that text is still in the post is wrong: drop it.
  const finalText = desc ? plain(desc).toLowerCase() : "";
  const quotedStillThere = (n: string) => {
    if (!/remov|left out|took out|deleted|dropped|changed|replaced/i.test(n)) return false;
    const quotes = [...n.matchAll(/["“”'‘’]([^"“”'‘’]{3,80})["“”'‘’]/g)].map((m) => m[1].trim().toLowerCase()).filter((q) => q.length >= 3);
    return quotes.some((q) => finalText.includes(q));
  };
  const notices = (Array.isArray(draft.notices) ? draft.notices : [])
    .filter((n: unknown) => typeof n === "string" && n.trim())
    .map((n: string) => fixPlaces(description, n.trim().replace(/<[^>]*>/g, "")).slice(0, 200))
    // don't tell the employer we removed Shomer Shabbos when we kept it
    .filter((n: string) => !(keptShomer && (SHOMER.test(n) || (/religio|observ/i.test(n) && !/frum|orthodox|religio|chasid|yeshivish|heimish/i.test(description)))))
    .filter((n: string) => !quotedStillThere(n))
    .slice(0, 4);

  if (userId) await admin.from("ai_usage").insert({ user_id: userId, kind: "job_writer" });

  return json({
    title: str(draft.title, 120),
    description: desc && textLength(desc) >= 30 ? desc : null,
    category_slug: main?.category_slug ?? null,
    subcategory_slug: main?.subcategory_slug ?? null,
    alternatives,
    employment_type: pick(draft.employment_type, EMPLOYMENT),
    work_arrangement: pick(draft.work_arrangement, ARRANGEMENT),
    city: place.city,
    state: place.state,
    salary_min: salaryPeriod ? salaryMin : null,
    salary_max: salaryPeriod ? salaryMax : null,
    salary_period: salaryPeriod,
    notices,
  });
});
