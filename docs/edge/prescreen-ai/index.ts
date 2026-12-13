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

// Prescreening interview AI.
// { action: "suggest_questions", job_id }      employer: up to 5 questions from the job post
// { action: "answer", answer_id }              candidate: transcribe one recorded answer + one follow-up question
// { action: "finalize", session_id }           called by the database after submit: summary, scorecard, debrief
// { action: "compare", job_id, session_ids }   employer: AI comparison + recommendation of 2-3 finished interviews
const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
const str = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const htmlToText = (h: string) => String(h ?? "").replace(/<li>/g, "\n- ").replace(/<\/(p|li|ul|ol)>/g, "\n").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\n{3,}/g, "\n\n").trim();

const FAIR = `Fair-hiring rules (always): judge only job-related skills, experience and how clearly the person answered. Never mention, infer or ask about age, gender, pregnancy, family or children, marital status, religion or religious observance (including Shabbos/holidays), ethnicity, national origin, accent, disability, health, appearance, or anything seen on video. Never invent facts the person did not say.`;

async function chat(system: string, user: string, schema: Record<string, unknown>, maxTokens = 1500) {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) throw new Error("ai_key_missing");
  let lastErr = "";
  for (const model of await aiModels("screening")) {
    const body: Record<string, unknown> = {
      model, messages: [{ role: "system", content: system }, { role: "user", content: user }],
      response_format: { type: "json_schema", json_schema: schema }, max_completion_tokens: maxTokens,
    };
    Object.assign(body, aiParams(model, { ...body, temperature: 0.2 }));
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(body), signal: AbortSignal.timeout(50_000),
      });
      if (!res.ok) { lastErr = `${model} ${res.status}: ${(await res.text()).slice(0, 200)}`; continue; }
      const data = await res.json();
      return JSON.parse(data?.choices?.[0]?.message?.content ?? "");
    } catch (e) { lastErr = `${model} ${String((e as Error)?.message ?? e).slice(0, 120)}`; }
  }
  throw new Error(lastErr || "ai_failed");
}

async function transcribe(bytes: Uint8Array, filename: string, mime: string) {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) throw new Error("ai_key_missing");
  let lastErr = "";
  // Speech-to-text models also come from the shared setting (ai_models.transcribe); built-in list if it can't be read.
  const set = await aiModels("transcribe");
  const models = set.some((m) => /transcribe|whisper/.test(m)) ? set : ["gpt-transcribe", "gpt-4o-mini-transcribe", "whisper-1"];
  for (const model of models) {
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: mime || "audio/webm" }), filename);
    form.append("model", model);
    form.append("response_format", "json");
    form.append("language", "en");
    try {
      const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(55_000),
      });
      if (!res.ok) { lastErr = `${model} ${res.status}: ${(await res.text()).slice(0, 200)}`; continue; }
      const data = await res.json();
      return str(data?.text, 6000);
    } catch (e) { lastErr = `${model} ${String((e as Error)?.message ?? e).slice(0, 120)}`; }
  }
  throw new Error(lastErr || "transcribe_failed");
}

// deno-lint-ignore no-explicit-any
async function transcribeAnswer(db: any, a: any) {
  if (a.transcript || !a.media_path) return a.transcript ?? null;
  const { data: blob, error } = await db.storage.from("interviews").download(a.media_path);
  if (error || !blob) throw new Error("download_failed");
  if (blob.size > 25 * 1024 * 1024) throw new Error("file_too_large");
  const ext = String(a.media_path).split(".").pop()?.toLowerCase() ?? "webm";
  const text = await transcribe(new Uint8Array(await blob.arrayBuffer()), `answer.${ext}`, blob.type);
  await db.from("prescreen_answers").update({ transcript: text || "(no speech detected)" }).eq("id", a.id);
  return text || "(no speech detected)";
}

async function rateOk(db: ReturnType<typeof createClient>, userId: string, kind: string, max: number) {
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db.from("ai_usage").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("kind", kind).gte("created_at", since);
  if ((count ?? 0) >= max) return false;
  await db.from("ai_usage").insert({ user_id: userId, kind });
  return true;
}

const SUGGEST_SCHEMA = { name: "questions", strict: true, schema: { type: "object", additionalProperties: false, required: ["questions"],
  properties: { questions: { type: "array", items: { type: "string" } } } } };
const FOLLOW_SCHEMA = { name: "follow_up", strict: true, schema: { type: "object", additionalProperties: false, required: ["follow_up"],
  properties: { follow_up: { type: "string" } } } };
const FINAL_SCHEMA = { name: "result", strict: true, schema: { type: "object", additionalProperties: false,
  required: ["summary", "scorecard", "strengths", "improve", "next_time"],
  properties: {
    summary: { type: "string" },
    scorecard: { type: "array", items: { type: "object", additionalProperties: false, required: ["requirement", "rating", "evidence"],
      properties: { requirement: { type: "string" }, rating: { type: "string", enum: ["strong", "partial", "not_shown"] }, evidence: { type: "string" } } } },
    strengths: { type: "array", items: { type: "string" } },
    improve: { type: "array", items: { type: "string" } },
    next_time: { type: "string" },
  } } };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const input = await req.json().catch(() => ({}));
  const action = String(input?.action ?? "");

  // ---- finalize (database calls this after submit; only ever processes a submitted session once) ----
  if (action === "finalize") {
    const sid = String(input?.session_id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(sid)) return json({ ok: false }, 400);
    const { data: claimed } = await db.from("prescreen_sessions").update({ ai_error: "processing" })
      .eq("id", sid).eq("status", "submitted").or("ai_error.is.null,ai_error.neq.processing").select("id, job_id, mode").maybeSingle();
    if (!claimed) return json({ ok: true, skipped: true });
    try {
      const { data: job } = await db.from("jobs").select("title, description, companies(name)").eq("id", claimed.job_id).maybeSingle();
      const { data: answers } = await db.from("prescreen_answers").select("id, question_id, follow_up_of, prompt, media_path, written_text, transcript, created_at")
        .eq("session_id", sid).order("created_at");
      const lines: string[] = [];
      for (const a of answers ?? []) {
        let text = a.written_text ?? a.transcript;
        if (!text && a.media_path) { try { text = await transcribeAnswer(db, a); } catch { text = "(recording could not be transcribed)"; } }
        lines.push(`${a.follow_up_of ? "Follow-up question" : "Question"}: ${a.prompt}\nAnswer: ${str(text, 4000)}`);
      }
      const r = await chat(
        `You review a job applicant's prescreening interview for an employer, and write private coaching tips for the applicant.\n${FAIR}\n` +
        `- summary: 3 to 4 neutral sentences on what the person showed, for the employer.\n` +
        `- scorecard: take the 3 to 6 most important requirements from the job post. For each: rating "strong" (clearly shown with specifics), "partial" (mentioned but thin) or "not_shown" (not covered). evidence: a short exact quote (max 25 words) from the answers, or "" when not shown.\n` +
        `- strengths: 2 to 3 short points for the applicant about what they did well in their answers.\n` +
        `- improve: 2 to 3 short, kind, practical tips on how to answer better next time (e.g. give a specific example, say the result, keep it shorter). About answering only, never about who they are, and never mention any hiring decision.\n` +
        `- next_time: one encouraging sentence.\nWrite in plain, simple English.`,
        `Job title: ${job?.title ?? ""}\nJob post:\n${htmlToText(job?.description ?? "").slice(0, 6000)}\n\nInterview:\n${lines.join("\n\n").slice(0, 24000)}`,
        FINAL_SCHEMA, 1800);
      const scorecard = (Array.isArray(r?.scorecard) ? r.scorecard : []).slice(0, 6).map((s: Record<string, unknown>) => ({
        requirement: str(s.requirement, 120), rating: ["strong", "partial", "not_shown"].includes(String(s.rating)) ? s.rating : "not_shown", evidence: str(s.evidence, 240),
      }));
      const debrief = { strengths: (r?.strengths ?? []).slice(0, 3).map((x: unknown) => str(x, 240)), improve: (r?.improve ?? []).slice(0, 3).map((x: unknown) => str(x, 240)), next_time: str(r?.next_time, 240) };
      await db.from("prescreen_sessions").update({ status: "processed", processed_at: new Date().toISOString(), summary: str(r?.summary, 1500), scorecard, debrief, ai_error: null }).eq("id", sid);
    } catch (e) {
      await db.from("prescreen_sessions").update({ status: "failed", ai_error: String((e as Error)?.message ?? e).slice(0, 300) }).eq("id", sid);
    }
    await db.rpc("prescreen_finalized", { _session_id: sid });
    return json({ ok: true });
  }

  // ---- signed-in actions ----
  const auth = req.headers.get("Authorization") ?? "";
  const userClient = createClient(URL_, ANON, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u } = await userClient.auth.getUser();
  const userId = u?.user?.id;
  if (!userId) return json({ ok: false, error: "not_signed_in", message: "Please sign in again." }, 401);

  if (action === "suggest_questions") {
    const jobId = String(input?.job_id ?? "");
    const { error: permErr } = await userClient.rpc("employer_get_prescreen", { _job_id: jobId });
    if (permErr) return json({ ok: false, error: "forbidden", message: "Job not found." }, 403);
    if (!(await rateOk(db, userId, "prescreen_suggest", 30))) return json({ ok: false, error: "rate_limited", message: "Too many suggestions this hour. Please try again later." }, 429);
    const { data: job } = await db.from("jobs").select("title, description").eq("id", jobId).maybeSingle();
    try {
      const r = await chat(
        `You write short prescreening interview questions for a job. ${FAIR}\nWrite 5 questions an applicant can answer out loud in under 2 minutes each. Each question under 25 words, about the job's real duties and requirements, open-ended ("Tell us about a time..."), one idea per question. No yes/no questions, no questions about availability on specific days, salary or personal life.`,
        `Job title: ${job?.title ?? ""}\nJob post:\n${htmlToText(job?.description ?? "").slice(0, 6000)}`, SUGGEST_SCHEMA, 600);
      const questions = (Array.isArray(r?.questions) ? r.questions : []).map((q: unknown) => str(q, 300)).filter((q: string) => q.length >= 5).slice(0, 5);
      return json({ ok: true, questions });
    } catch {
      return json({ ok: false, error: "ai_failed", message: "We couldn't suggest questions right now. Please write your own or try again." }, 502);
    }
  }

  if (action === "answer") {
    const answerId = String(input?.answer_id ?? "");
    const { data: a } = await db.from("prescreen_answers").select("id, session_id, question_id, follow_up_of, prompt, media_path, transcript, prescreen_sessions!inner(candidate_id, job_id, mode, status)")
      .eq("id", answerId).maybeSingle();
    // deno-lint-ignore no-explicit-any
    const s = (a as any)?.prescreen_sessions;
    if (!a || !s || s.candidate_id !== userId) return json({ ok: false, error: "not_found", message: "Answer not found." }, 404);
    if (s.mode !== "ai" || s.status !== "in_progress") return json({ ok: false, error: "closed", message: "This interview is already submitted." }, 409);
    if (!(await rateOk(db, userId, "prescreen_answer", 40))) return json({ ok: false, error: "rate_limited", message: "Too many recordings this hour. Please try again later." }, 429);
    let transcript: string | null = null;
    try { transcript = await transcribeAnswer(db, a); }
    catch { return json({ ok: true, transcribed: false, follow_up: null }); } // the final review retries
    let followUp: string | null = null;
    if (!a.follow_up_of) {
      const { data: p } = await db.from("job_prescreens").select("follow_ups").eq("job_id", s.job_id).maybeSingle();
      if (p?.follow_ups && transcript && transcript.length > 15) {
        try {
          const { data: job } = await db.from("jobs").select("title").eq("id", s.job_id).maybeSingle();
          const r = await chat(
            `You are a friendly interviewer for the job "${job?.title ?? ""}". ${FAIR}\nAsk ONE short follow-up question (under 25 words) that digs into something specific the applicant just said, e.g. asking for an example, a result or how they did it. Only about the work. If the answer was empty or off-topic, ask them to give a specific example related to the question.`,
            `Question: ${a.prompt}\nApplicant's answer: ${transcript.slice(0, 4000)}`, FOLLOW_SCHEMA, 200);
          followUp = str(r?.follow_up, 300) || null;
        } catch { followUp = null; }
        if (followUp) await db.from("prescreen_answers").update({ follow_up_prompt: followUp }).eq("id", a.id);
      }
    }
    return json({ ok: true, transcribed: true, follow_up: followUp });
  }

  if (action === "compare") {
    const jobId = String(input?.job_id ?? "");
    const ids: string[] = Array.isArray(input?.session_ids) ? input.session_ids.map(String).slice(0, 3) : [];
    if (ids.length < 2) return json({ ok: false, error: "bad_request", message: "Pick 2 or 3 interviews to compare." }, 400);
    // Permission + data in one go: the RPC only answers for the job's own employer.
    const { data: rows, error: permErr } = await userClient.rpc("employer_prescreen_results", { _job_id: jobId });
    if (permErr) return json({ ok: false, error: "forbidden", message: "Job not found." }, 403);
    // deno-lint-ignore no-explicit-any
    const picked = ids.map((id) => (rows ?? []).find((r: any) => r.session_id === id)).filter(Boolean);
    // deno-lint-ignore no-explicit-any
    if (picked.length !== ids.length || picked.some((r: any) => !["processed", "failed"].includes(r.status)))
      return json({ ok: false, error: "not_ready", message: "Only finished interviews can be compared." }, 400);
    if (!(await rateOk(db, userId, "prescreen_compare", 20))) return json({ ok: false, error: "rate_limited", message: "Too many comparisons this hour. Please try again later." }, 429);
    const { data: job } = await db.from("jobs").select("title, description").eq("id", jobId).maybeSingle();
    const letters = ["A", "B", "C"];
    const blocks: string[] = [];
    for (let i = 0; i < picked.length; i++) {
      // deno-lint-ignore no-explicit-any
      const r: any = picked[i];
      const { data: cp } = await db.from("candidate_profiles").select("headline, summary, skills, job_titles, years_experience, experience, education, certifications").eq("user_id", r.candidate_id).maybeSingle();
      // deno-lint-ignore no-explicit-any
      const exp = (Array.isArray(cp?.experience) ? cp.experience : []).slice(0, 6).map((e: any) => `${str(e.title, 80)} at ${str(e.company, 80)} (${str(e.start, 10)}–${str(e.end, 10)})`).join("; ");
      // deno-lint-ignore no-explicit-any
      const edu = (Array.isArray(cp?.education) ? cp.education : []).slice(0, 4).map((e: any) => `${str(e.degree, 80)} ${str(e.year, 20)}`).join("; ");
      // deno-lint-ignore no-explicit-any
      const answers = (Array.isArray(r.answers) ? r.answers : []).map((a: any) => `${a.follow_up_of ? "Follow-up" : "Q"}: ${str(a.prompt, 300)}\nA: ${str(a.written_text ?? a.transcript ?? "(no answer text)", 1500)}`).join("\n");
      blocks.push(`=== Candidate ${letters[i]} ===\nProfile: ${cp ? `${str(cp.headline, 120)}. ${str(cp.summary, 600)} Skills: ${(cp.skills ?? []).slice(0, 25).join(", ")}. Years: ${cp.years_experience ?? "unknown"}. Experience: ${exp || "none listed"}. Education: ${edu || "none listed"}. Certifications: ${(cp.certifications ?? []).join(", ") || "none listed"}.` : "No profile details."}\nInterview scorecard: ${JSON.stringify(r.scorecard ?? [])}\nInterview answers:\n${answers}`);
    }
    const CMP_SCHEMA = { name: "compare", strict: true, schema: { type: "object", additionalProperties: false,
      required: ["recommended", "headline", "why", "candidates", "verify_next", "missing_info"],
      properties: {
        recommended: { type: "string", enum: [...letters.slice(0, picked.length), "none"] },
        headline: { type: "string" },
        why: { type: "array", items: { type: "string" } },
        candidates: { type: "array", items: { type: "object", additionalProperties: false, required: ["letter", "fit", "strengths", "gaps", "risks"],
          properties: { letter: { type: "string" }, fit: { type: "string", enum: ["strong", "good", "partial", "weak"] },
            strengths: { type: "array", items: { type: "string" } }, gaps: { type: "array", items: { type: "string" } }, risks: { type: "array", items: { type: "string" } } } } },
        verify_next: { type: "array", items: { type: "string" } },
        missing_info: { type: "array", items: { type: "string" } },
      } } };
    try {
      const r = await chat(
        `You help an employer compare job applicants for one job. ${FAIR}\nCompare the candidates ONLY against the job's requirements, using their profile facts and interview answers. Same criteria for everyone. Cite evidence briefly (e.g. "said: '...'" or "profile: 5 years as ..."). If information is missing, say so instead of guessing.\n` +
        `- recommended: the letter of the strongest job match, or "none" if they are too close or there isn't enough information.\n- headline: one sentence with the recommendation.\n- why: 2-4 reasons with evidence.\n- candidates: for each letter, fit (strong/good/partial/weak), 1-3 strengths, 1-3 gaps vs the requirements, 0-2 risks or concerns (job-related only).\n- verify_next: 2-4 things the employer should check in a real interview or reference check.\n- missing_info: what information was missing.\nThis supports the employer's own decision; it is not a hiring decision. Plain, simple English.`,
        `Job title: ${job?.title ?? ""}\nJob post:\n${htmlToText(job?.description ?? "").slice(0, 5000)}\n\n${blocks.join("\n\n").slice(0, 26000)}`, CMP_SCHEMA, 1800);
      const toId = (l: string) => picked[letters.indexOf(l)] as { session_id: string } | undefined;
      // The AI only saw letters; show the employer real names (letter added if two names are the same).
      // deno-lint-ignore no-explicit-any
      const names = picked.map((p: any) => str(p.candidate_name, 60) || "Applicant");
      const label = names.map((n, i) => (names.filter((x) => x === n).length > 1 ? `${n} (${letters[i]})` : n));
      const named = (s: string) => s.replace(/\bCandidate ([ABC])\b/g, (m, l) => label[letters.indexOf(l)] ?? m);
      const list = (v: unknown, n: number) => (Array.isArray(v) ? v : []).slice(0, n).map((x) => named(str(x, 260)));
      return json({
        ok: true,
        recommended_session_id: r?.recommended && r.recommended !== "none" ? toId(r.recommended)?.session_id ?? null : null,
        headline: named(str(r?.headline, 300)), why: list(r?.why, 4),
        // deno-lint-ignore no-explicit-any
        candidates: (Array.isArray(r?.candidates) ? r.candidates : []).map((c: any) => ({ session_id: toId(String(c.letter))?.session_id ?? null, fit: c.fit,
          strengths: list(c.strengths, 3), gaps: list(c.gaps, 3), risks: list(c.risks, 2) })).filter((c: { session_id: string | null }) => c.session_id),
        verify_next: list(r?.verify_next, 4), missing_info: list(r?.missing_info, 4),
      });
    } catch {
      return json({ ok: false, error: "ai_failed", message: "We couldn't compare these right now. Please try again." }, 502);
    }
  }

  return json({ ok: false, error: "unknown_action" }, 400);
});
