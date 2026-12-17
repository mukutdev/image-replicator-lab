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

// Receives jobs straight from the WhatsApp automation (n8n), the same fields n8n sends to WordPress,
// and publishes them on the new site 1:1 (same title, same text, same recruiter email).
// AI only picks the category, area, pay numbers and job type (WordPress keeps these as free text).
// Auth: header x-ingest-key must equal the JOB_INGEST_KEY secret. No duplicates: WordPress id or WhatsApp message id.
// Body: { title, description, company, location, salary, job_type, recruiter_email,
//         wp_id?, wp_slug?, wp_link?, message_id?, group_id?, index? }
const SITE = (Deno.env.get("SITE_URL") ?? "https://staging.jobsanytime.net").replace(/\/$/, "");
const EMPLOYMENT = ["full_time", "part_time", "temporary", "contract", "internship"];
const ARRANGEMENT = ["on_site", "hybrid", "remote"];
const PERIODS = ["hour", "day", "week", "month", "year"];
const MARKETS = "Airmont, NY|Atlanta, GA|Aventura, FL|Bala Cynwyd, PA|Baltimore, MD|Belle Harbor, NY|Boca Raton, FL|Boro Park, NY|Brighton, MA|Brookline, MA|Catskills, NY|Cedarhurst, NY|Chicago, IL|Cincinnati, OH|Cleveland Heights, OH|Clifton, NJ|Dallas, TX|Detroit, MI|Elizabeth, NJ|Far Rockaway, NY|Flatbush, NY|Forest Hills, NY|Fort Lauderdale, FL|Fresh Meadows, NY|Great Neck, NY|Henderson, NV|Houston, TX|Inwood, NY|Jackson, NJ|Jacksonville, FL|Kensington, Brooklyn|Kew Garden Hills, NY|Kew Gardens, NY|Lakewood, NJ|Lawrence, NY|Linden, NJ|Long Beach, NY|Long Branch, NJ|Los Angeles, CA|Lower East Side, NY|Manhattan, NY|Marine Park, Brooklyn|Matawan, NJ|Miami Beach, FL|Minneapolis, MN|Monroe, NY|Monroe Township, NJ|Monsey, NY|Mountaindale, NY|New Rochelle, NY|New Square, NY|North Miami Beach, FL|North Plainfield, NJ|Norfolk, VA|Passaic, NJ|Peekskill, NY|Philadelphia, PA|Plano, TX|Pomona, NY|Providence, RI|Rego Park, NY|Rochester, NY|Roslyn Heights, NY|Savannah, GA|Scranton, PA|Seagate, Brooklyn|Seattle, WA|South Fallsburg, NY|South Bend, IN|Southfield, MI|Spring Valley, NY|St. Louis, MO|Staten Island, NY|Toms River, NJ|Union City, NJ|Upper West Side, Manhattan|Waterbury, CT|West Roxbury, MA|Williamsburg, Brooklyn|Woodmere, NY"
  .split("|").map((n) => ({ name: n, slug: n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") }));
const MARKET_SLUGS = new Set(MARKETS.map((m) => m.slug));

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const plain = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&#8211;|&#8212;/g, "-").replace(/&#8217;/g, "'").replace(/&#038;|&amp;/g, "&").replace(/\s+/g, " ").trim();
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const str = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
// Same as WordPress's auto-paragraphs: blank line = new paragraph, single line break = <br>.
function toHtml(t: string): string {
  if (/<(p|br|ul|ol|li|strong|b|em|h\d)\b/i.test(t)) return t;
  return t.replace(/\r/g, "").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)
    .map((b) => `<p>${esc(b).replace(/\n/g, "<br>\n")}</p>`).join("\n");
}
function sameKey(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  const expected = Deno.env.get("JOB_INGEST_KEY") ?? "";
  if (expected.length < 16) return json({ ok: false, error: "not set up" }, 503);
  if (!sameKey(req.headers.get("x-ingest-key") ?? "", expected)) return json({ ok: false, error: "not allowed" }, 403);

  const b = await req.json().catch(() => null);
  const job = Array.isArray(b) ? b[0] : b;
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // Dec 17 (Mukut: "every single job posted accurately"): every WhatsApp message is recorded (ingest_messages), every failed save
  // is kept (ingest_failures), and the ingest-audit function compares the jobs in each message with the jobs saved, every 10 minutes.
  const msgId = str(job?.message_id, 300);
  const sourceText = typeof job?.source_text === "string" ? job.source_text.slice(0, 8000) : "";
  if (msgId) await db.rpc("ingest_note_message", { _message_id: msgId, _group_id: str(job?.group_id, 200), _body: sourceText }).then(() => null, () => null);
  if (job?.action === "seen") return json({ ok: true, seen: !!msgId });
  const fail = async (status: number, error: string) => {
    await db.rpc("ingest_note_failure", { _message_id: msgId, _idx: Number.isInteger(job?.index) ? job.index : null, _title: str(job?.title, 200), _error: error, _payload: job ?? null }).then(() => null, () => null);
    return json({ ok: false, error }, status);
  };
  const title = str(job?.title, 200);
  let description = typeof job?.description === "string" ? job.description.slice(0, 20000) : "";
  if (!title) return await fail(400, "title is required");
  // Dec 17 (Aron): short WhatsApp jobs were lost ("Secretary" / "Entry level" texts: under 10 characters -> 400, under 30 -> DB check).
  // A short text is kept and completed with a sentence from the title, town, pay and job type, so it always saves.
  if (plain(description).length < 60) {
    const loc = str(job?.location, 200), typ = str(job?.job_type, 60), pay = str(job?.salary, 200), own = plain(description);
    description = [own && own.toLowerCase() !== title.toLowerCase() ? esc(own) : "",
      esc(`${title} position${loc ? ` in ${loc}` : ""}.`), pay ? `Pay: ${esc(pay)}.` : "", typ ? `Job type: ${esc(typ)}.` : "", "Apply on JobsAnytime."]
      .filter(Boolean).map((l) => `<p>${l}</p>`).join("\n");
  }
  const wpId = Number(job?.wp_id) > 0 ? Number(job.wp_id) : null;
  const messageId = str(job?.message_id, 200);
  if (!wpId && !messageId) return await fail(400, "wp_id or message_id is required");

  const meta = { company: str(job?.company, 200) ?? "", location: str(job?.location, 200) ?? "", salary: str(job?.salary, 200) ?? "", job_type: str(job?.job_type, 60) ?? "", recruiter_email: str(job?.recruiter_email, 200) ?? "" };

  // AI files the job (category, area, pay numbers, job type). If the AI is down, the job still goes live under "Other".
  let map: Record<string, unknown> = { category_slug: "other", subcategory_slug: "other" };
  try {
    const { data: cats } = await db.from("job_categories").select("slug, name, job_subcategories(slug, name, active)").eq("active", true);
    const catMap = new Map<string, Set<string>>((cats ?? []).map((c: { slug: string; job_subcategories: { slug: string; active: boolean }[] }) =>
      [c.slug, new Set(c.job_subcategories.filter((s) => s.active).map((s) => s.slug))]));
    const catList = (cats ?? []).map((c: { slug: string; job_subcategories: { slug: string; active: boolean }[] }) =>
      `${c.slug}: ${c.job_subcategories.filter((s) => s.active).map((s) => s.slug).join(", ")}`).join("\n");
    const system = `You file job posts for JobsAnytime, a job board for Jewish communities in the US. For EACH post return one object.
Return ONLY JSON: {"jobs":[{"id":number,"skip_reason":string|null,"title_fix":string|null,"category_slug":string,"subcategory_slug":string|null,
"employment_type":"${EMPLOYMENT.join("|")}","work_arrangement":"${ARRANGEMENT.join("|")}","city":string|null,"state":"2-letter"|null,"market_slug":string|null,
"salary_min":number|null,"salary_max":number|null,"salary_period":"${PERIODS.join("|")}"|null,"experience_level":"any|entry|mid|senior"}]}
Rules:
- skip_reason: only when the post is empty or clearly not a job ad (e.g. "test"); otherwise null.
- title_fix: a clean, professional title only if the given title is ALL CAPS, cut off mid-word, or messy; else null. Never change the meaning.
- category_slug/subcategory_slug: from this list only (category: subcategories), by what the person does day to day:
${catList}
- employment_type from the job type / text (35+ h or "full time" = full_time). Commission-only sales or 1099 = contract.
- work_arrangement: remote / hybrid only when stated; else on_site.
- city/state: the job's town. Brooklyn neighborhoods (Boro Park, Williamsburg, Flatbush, Crown Heights...) -> that neighborhood or "Brooklyn", NY. Remote with no town -> city "Remote".
- market_slug: the nearest community from this list, or null when none is within ~15 miles: ${MARKETS.map((m) => m.slug).join(", ")}.
  Generic "Brooklyn" -> boro-park-ny. NYC / New York -> manhattan-ny. Five Towns / Valley Stream -> cedarhurst-ny. Rockland County / Chestnut Ridge -> monsey-ny. Remote -> null.
- experience_level: "entry" when the post says beginner, no experience (needed), will train, entry level, junior or first job; "senior" for senior / lead roles or 7+ years; "mid" when 2-6 years are asked; else "any".
- salary: only numbers that are stated. "$75K" -> 75000/75000/year. "$28-35/hr" -> 28/35/hour. One number = min and max. Commission only or no pay stated -> all null.`;

    const user = JSON.stringify([{ id: 1, title, location: meta.location, salary: meta.salary, job_type: meta.job_type, text: plain(description).slice(0, 1500) }]);
    const key = Deno.env.get("OPENAI_API_KEY");
    let content: string | null = null;
    for (const model of key ? await aiModels("filing") : []) {
      const payload = aiParams(model, { temperature: 0, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: user }] });
      const ai = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(60000) }).catch(() => null);
      if (ai?.ok) { content = (await ai.json())?.choices?.[0]?.message?.content ?? null; if (content) break; }
    }
    const a = content ? (JSON.parse(content)?.jobs ?? [])[0] : null;
    if (a) {
      const num = (v: unknown) => (typeof v === "number" && isFinite(v) && v > 0 && v < 10_000_000 ? Math.round(v * 100) / 100 : null);
      let cat = typeof a.category_slug === "string" && catMap.has(a.category_slug) ? a.category_slug : "other";
      let sub = typeof a.subcategory_slug === "string" && catMap.get(cat)?.has(a.subcategory_slug) ? a.subcategory_slug : null;
      if (cat === "other") sub = catMap.get("other")?.has("other") ? "other" : null;
      let min = num(a.salary_min), max = num(a.salary_max);
      if (min !== null && max === null) max = min;
      if (max !== null && min === null) min = max;
      if (min !== null && max !== null && min > max) [min, max] = [max, min];
      const period = min !== null && typeof a.salary_period === "string" && PERIODS.includes(a.salary_period) ? a.salary_period : null;
      map = {
        category_slug: cat, subcategory_slug: sub,
        employment_type: typeof a.employment_type === "string" && EMPLOYMENT.includes(a.employment_type) ? a.employment_type : "full_time",
        work_arrangement: typeof a.work_arrangement === "string" && ARRANGEMENT.includes(a.work_arrangement) ? a.work_arrangement : "on_site",
        // The AI sometimes puts the community slug (e.g. "boro-park-ny") in city; fall back to the posted location then.
        city: typeof a.city === "string" && !/^[a-z0-9]+(-[a-z0-9]+)+$/.test(a.city.trim()) ? str(a.city, 80) : str(meta.location.split(",")[0], 80), state: typeof a.state === "string" && /^[A-Za-z]{2}$/.test(a.state.trim()) ? a.state.trim().toUpperCase() : null,
        market_slug: typeof a.market_slug === "string" && MARKET_SLUGS.has(a.market_slug) ? a.market_slug : null,
        salary_min: period ? min : null, salary_max: period ? max : null, salary_period: period,
        experience_level: typeof a.experience_level === "string" && ["any", "entry", "mid", "senior"].includes(a.experience_level) ? a.experience_level : "any",
      };
    }
  } catch (e) {
    console.error("filing failed", String(e));
  }

  const src = {
    wp_id: wpId, slug: str(job?.wp_slug, 200), link: str(job?.wp_link, 500),
    message_id: messageId, group_id: str(job?.group_id, 200), index: Number.isInteger(job?.index) ? job.index : 0,
    title, content_html: toHtml(description), ...meta,
  };
  const { data, error } = await db.rpc("job_ingest_apply", { _src: src, _map: map });
  if (error) { console.error("ingest failed", error.message); return await fail(500, `could not save the job: ${error.message}`); }
  const out = data as { outcome: string; job_id: string; slug?: string };
  let slug = out.slug ?? null;
  if (!slug && out.job_id) { const { data: j } = await db.from("jobs").select("slug").eq("id", out.job_id).maybeSingle(); slug = j?.slug ?? null; }
  return json({ ok: true, outcome: out.outcome, job_id: out.job_id, link: slug ? `${SITE}/jobs/${slug}` : null });
});

