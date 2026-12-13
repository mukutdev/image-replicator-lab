import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { strFromU8, unzipSync } from "npm:fflate@0.8.2";
import { extractText, getDocumentProxy } from "npm:unpdf@0.12.1";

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

// Reads the signed-in seeker's uploaded resume (PDF or Word), extracts the facts with AI,
// and saves them to their profile. Body: {} (own resume). Self-test: { self_test_key, user_id }.
const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const MAX_PER_HOUR = 10;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

const SYSTEM = `You read resumes for JobsAnytime, a job board, and extract facts into JSON.
Rules:
- Use ONLY facts written in the resume. Never invent, guess or embellish. If something is missing use "" or [] or null.
- Do NOT extract sensitive personal details: age, birth date, gender, marital status, family, religion or religious observance (e.g. Shabbos/Sabbath, holidays), nationality, immigration status, health, photo, SSN/ID numbers, home address, phone, email, links.
- headline: the person's professional title in under 8 words, e.g. "Bookkeeper and office manager".
- summary: 2 short sentences, neutral tone, no "I", no adjectives like "passionate"/"dynamic". Only what the resume supports.
- skills: up to 25 concrete skills/tools (e.g. "QuickBooks", "Payroll", "Spanish"); short, Title Case, no duplicates, no soft-skill filler.
- job_titles: up to 6 distinct job titles held.
- experience: newest first, up to 10 PAID or volunteer roles. Never list career breaks, gaps, leave (maternity/family/medical), job searching or study periods as experience. start/end as "YYYY-MM" or "YYYY" exactly as supported by the resume; end "Present" if current; "" if unknown. highlights: up to 4 short facts per role, rewritten briefly, no invented numbers.
- years_experience: total paid work years computed from the dates (overlaps counted once), rounded to 0.5; null if dates are unclear.
- education: school, degree (or program), year as "YYYY", or "YYYY (expected)" if not finished ("" if unknown).
- languages and certifications only if written.
- Never include pay, salary, wages, rates, hours worked, schedules or pay dates anywhere.
- document_type (decide FIRST): "resume" ONLY if the document is one person's resume/CV, written about that person and listing the jobs THEY held and/or their education. Use "cover_letter", "letter" (employment verification, reference, offer, pay letters), "report_or_article" (reviews, audits, proposals, articles, notes), "form_or_record" (pay stubs, tax/government forms, IDs, invoices, school forms), "job_ad", or "other" for everything else. If unsure, it is NOT "resume". If not "resume", return empty values for every other field.`;

const SCHEMA = {
  name: "resume",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["document_type", "headline", "summary", "skills", "job_titles", "years_experience", "experience", "education", "languages", "certifications"],
    properties: {
      document_type: { type: "string", enum: ["resume", "cover_letter", "letter", "report_or_article", "form_or_record", "job_ad", "other"] },
      headline: { type: "string" },
      summary: { type: "string" },
      skills: { type: "array", items: { type: "string" } },
      job_titles: { type: "array", items: { type: "string" } },
      years_experience: { type: ["number", "null"] },
      experience: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["title", "company", "location", "start", "end", "highlights"],
          properties: {
            title: { type: "string" }, company: { type: "string" }, location: { type: "string" },
            start: { type: "string" }, end: { type: "string" }, highlights: { type: "array", items: { type: "string" } },
          },
        },
      },
      education: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["school", "degree", "year"],
          properties: { school: { type: "string" }, degree: { type: "string" }, year: { type: "string" } },
        },
      },
      languages: { type: "array", items: { type: "string" } },
      certifications: { type: "array", items: { type: "string" } },
    },
  },
};

function decodeXml(s: string) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, "&");
}
function docxText(bytes: Uint8Array) {
  const files = unzipSync(bytes, { filter: (f) => f.name === "word/document.xml" });
  const xml = files["word/document.xml"];
  if (!xml) throw new Error("not_docx");
  const body = strFromU8(xml)
    .replace(/<w:tab\/>/g, "\t").replace(/<w:br[^>]*\/>/g, "\n").replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "");
  return decodeXml(body);
}
async function pdfText(bytes: Uint8Array) {
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(pdf, { mergePages: true });
  return Array.isArray(text) ? text.join("\n") : String(text ?? "");
}
const clean = (t: string) => t.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();

function b64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

async function callAI(userContent: unknown) {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) throw new Error("ai_key_missing");
  let lastErr = "";
  for (const model of await aiModels("resume")) {
    const body: Record<string, unknown> = {
      model,
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content: userContent }],
      response_format: { type: "json_schema", json_schema: SCHEMA },
      max_completion_tokens: 2500,
    };
    Object.assign(body, aiParams(model, { ...body, temperature: 0 }));
    let res: Response;
    try {
      res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(55_000),
      });
    } catch (e) { lastErr = `${model} ${String((e as Error)?.name ?? e)}`; continue; }
    if (!res.ok) { lastErr = `${model} ${res.status}: ${(await res.text()).slice(0, 200)}`; continue; }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    try { return JSON.parse(content); } catch { lastErr = `${model} bad json`; }
  }
  throw new Error(lastErr || "ai_failed");
}

const PAY = /\b(salary|salaries|wages?|hourly|compensation|paycheck|pay rate)\b|\b(paid|earn(?:ed|ing|s)?|rais(?:e|ed) to|making)\b[^.;]{0,25}\$\s?\d|\$\s?\d[\d,.]*\s?k?\+?\s*(?:\/|per)\s*(?:hr|hour|wk|week|mo|month|yr|year|annum)\b/i;
const BREAK = /^(career break|career gap|gap year|maternity|paternity|family leave|medical leave|parental leave|sabbatical|job search(ing)?|break)\b/i;

// deno-lint-ignore no-explicit-any
function tidy(p: any) {
  const str = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const list = (v: unknown, n: number, len: number) => {
    const seen = new Set<string>(); const out: string[] = [];
    for (const x of Array.isArray(v) ? v : []) { const s = str(x, len); const k = s.toLowerCase(); if (s && !seen.has(k)) { seen.add(k); out.push(s); } if (out.length >= n) break; }
    return out;
  };
  const yrs = typeof p?.years_experience === "number" && p.years_experience >= 0 ? Math.min(60, Math.round(p.years_experience * 2) / 2) : null;
  return {
    headline: str(p?.headline, 120),
    summary: str(p?.summary, 1500).split(/(?<=[.!?])\s+/).filter((s) => !PAY.test(s)).join(" "),
    skills: list(p?.skills, 25, 60),
    job_titles: list(p?.job_titles, 6, 80),
    years_experience: yrs,
    // deno-lint-ignore no-explicit-any
    experience: (Array.isArray(p?.experience) ? p.experience : []).slice(0, 10).map((e: any) => ({
      title: str(e?.title, 100), company: str(e?.company, 100), location: str(e?.location, 80),
      start: str(e?.start, 10), end: str(e?.end, 10), highlights: list(e?.highlights, 4, 220).filter((h) => !PAY.test(h)),
    })).filter((e: { title: string; company: string }) => (e.title || e.company) && !(BREAK.test(e.title) && !e.company)),
    // deno-lint-ignore no-explicit-any
    education: (Array.isArray(p?.education) ? p.education : []).slice(0, 6).map((e: any) => ({
      school: str(e?.school, 120), degree: str(e?.degree, 120), year: str(e?.year, 20),
    })).filter((e: { school: string; degree: string }) => e.school || e.degree),
    languages: list(p?.languages, 10, 40),
    certifications: list(p?.certifications, 15, 100),
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const input = await req.json().catch(() => ({}));

  // Who is asking
  let userId: string | null = null;
  if (input?.self_test_key) {
    const { data: ok } = await db.rpc("consume_ops_key", { _key: String(input.self_test_key), _purpose: "resume_test" });
    if (ok === true && typeof input.user_id === "string") userId = input.user_id;
    if (!userId) return json({ ok: false, error: "forbidden" }, 403);
  } else {
    const auth = req.headers.get("Authorization") ?? "";
    const userClient = createClient(URL_, ANON, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const { data } = await userClient.auth.getUser();
    userId = data?.user?.id ?? null;
    if (!userId) return json({ ok: false, error: "not_signed_in", message: "Please sign in again." }, 401);
  }

  const { data: profile } = await db.from("candidate_profiles").select("user_id, resume_path").eq("user_id", userId).maybeSingle();
  if (!profile?.resume_path) return json({ ok: false, error: "no_resume", message: "Upload your resume first." }, 400);
  const path = String(profile.resume_path);
  if (!path.startsWith(`${userId}/`)) return json({ ok: false, error: "forbidden" }, 403);

  // Rate limit (shared ai_usage log)
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db.from("ai_usage").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("kind", "resume_parse").gte("created_at", since);
  if ((count ?? 0) >= MAX_PER_HOUR) return json({ ok: false, error: "rate_limited", message: "You've read your resume many times this hour. Please try again later." }, 429);
  await db.from("ai_usage").insert({ user_id: userId, kind: "resume_parse" });
  await db.from("candidate_profiles").update({ resume_parse_status: "processing" }).eq("user_id", userId);

  const fail = async (error: string, message: string, status = 422) => {
    await db.from("candidate_profiles").update({ resume_parse_status: "failed" }).eq("user_id", userId);
    return json({ ok: false, error, message }, status);
  };

  try {
    const { data: blob, error: dlErr } = await db.storage.from("resumes").download(path);
    if (dlErr || !blob) return await fail("download_failed", "We couldn't open your resume. Please upload it again.");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const isPdf = path.toLowerCase().endsWith(".pdf") || (bytes[0] === 0x25 && bytes[1] === 0x50);

    let text = "";
    try { text = clean(isPdf ? await pdfText(bytes) : docxText(bytes)); } catch { text = ""; }

    let parsed;
    if (text.length >= 150) {
      parsed = await callAI(`Resume text:\n"""\n${text.slice(0, 30000)}\n"""`);
    } else if (isPdf && bytes.length <= 5_000_000) {
      // Scanned / image PDF: let the model read the file itself.
      parsed = await callAI([
        { type: "file", file: { filename: "resume.pdf", file_data: `data:application/pdf;base64,${b64(bytes)}` } },
        { type: "text", text: "Extract the resume facts from this PDF." },
      ]);
      text = "";
    } else {
      return await fail("unreadable", "We couldn't read text from this file. Please upload a PDF or Word resume with selectable text.");
    }
    const notResume = () => fail("not_a_resume", "This file doesn't look like a resume. Please upload your resume (PDF or Word).");
    if (parsed?.document_type !== "resume") return await notResume();

    const profileData = tidy(parsed);
    if (!profileData.experience.length && !profileData.education.length) return await notResume();
    if (!text) {
      // Scanned PDF: keep a searchable text built from the extracted facts.
      text = [profileData.headline, profileData.summary, profileData.job_titles.join(", "), profileData.skills.join(", "),
        ...profileData.experience.map((e) => [e.title, e.company, e.location, e.highlights.join("; ")].filter(Boolean).join(" - ")),
        ...profileData.education.map((e) => [e.degree, e.school].filter(Boolean).join(", ")),
        profileData.languages.join(", "), profileData.certifications.join(", ")].filter(Boolean).join("\n");
    }
    const { error: saveErr } = await db.rpc("save_parsed_resume", { _user_id: userId, _path: path, _text: text, _p: profileData });
    if (saveErr) return await fail("save_failed", "We read your resume but couldn't save it. Please try again.", 500);
    return json({ ok: true, profile: profileData });
  } catch (e) {
    console.error("resume-parse", String((e as Error)?.message ?? e).slice(0, 300));
    return await fail("failed", "Something went wrong reading your resume. Please try again in a minute.", 500);
  }
});
