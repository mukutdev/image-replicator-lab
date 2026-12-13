import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Copies new jobs from the old WordPress site (where the WhatsApp automation posts them) to the new site.
// Runs every 10 minutes from pg_cron. Safe to call more often: one run per 3 minutes, and each WordPress post is handled once.
// Flow: read the newest WordPress posts -> drop ones already handled -> AI picks category / area / pay / job type
// -> public.wp_sync_apply (reposts refresh the existing job instead of duplicating) -> private.wp_import_run().
const WP_FEED = "https://jobsanytime.net/wp-json/wp/v2/jobs";
const MAX_PER_RUN = 15;
const EMPLOYMENT = ["full_time", "part_time", "temporary", "contract", "internship"];
const ARRANGEMENT = ["on_site", "hybrid", "remote"];
const PERIODS = ["hour", "day", "week", "month", "year"];
const MARKETS = "Airmont, NY|Atlanta, GA|Aventura, FL|Bala Cynwyd, PA|Baltimore, MD|Belle Harbor, NY|Boca Raton, FL|Boro Park, NY|Brighton, MA|Brookline, MA|Catskills, NY|Cedarhurst, NY|Chicago, IL|Cincinnati, OH|Cleveland Heights, OH|Clifton, NJ|Dallas, TX|Detroit, MI|Elizabeth, NJ|Far Rockaway, NY|Flatbush, NY|Forest Hills, NY|Fort Lauderdale, FL|Fresh Meadows, NY|Great Neck, NY|Henderson, NV|Houston, TX|Inwood, NY|Jackson, NJ|Jacksonville, FL|Kensington, Brooklyn|Kew Garden Hills, NY|Kew Gardens, NY|Lakewood, NJ|Lawrence, NY|Linden, NJ|Long Beach, NY|Long Branch, NJ|Los Angeles, CA|Lower East Side, NY|Manhattan, NY|Marine Park, Brooklyn|Matawan, NJ|Miami Beach, FL|Minneapolis, MN|Monroe, NY|Monroe Township, NJ|Monsey, NY|Mountaindale, NY|New Rochelle, NY|New Square, NY|North Miami Beach, FL|North Plainfield, NJ|Norfolk, VA|Passaic, NJ|Peekskill, NY|Philadelphia, PA|Plano, TX|Pomona, NY|Providence, RI|Rego Park, NY|Rochester, NY|Roslyn Heights, NY|Savannah, GA|Scranton, PA|Seagate, Brooklyn|Seattle, WA|South Fallsburg, NY|South Bend, IN|Southfield, MI|Spring Valley, NY|St. Louis, MO|Staten Island, NY|Toms River, NJ|Union City, NJ|Upper West Side, Manhattan|Waterbury, CT|West Roxbury, MA|Williamsburg, Brooklyn|Woodmere, NY"
  .split("|").map((n) => ({ name: n, slug: n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") }));
const MARKET_SLUGS = new Set(MARKETS.map((m) => m.slug));
const META_KEYS = ["salary", "job_type", "location", "plan_type", "company_name", "recruiter_name", "recruiter_email", "recruiter_phone", "submission_date", "pmpro_default_level"];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const plain = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&#8211;|&#8212;/g, "-").replace(/&#8217;/g, "'").replace(/&#038;|&amp;/g, "&").replace(/\s+/g, " ").trim();

// deno-lint-ignore no-explicit-any
type Wp = any;

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));
  const dryRun = body?.dry_run === true;

  const { data: may } = await db.rpc("wp_sync_may_run");
  if (may !== true && !dryRun) return json({ ok: true, skipped: "ran recently" });

  // 1. Newest WordPress posts
  const res = await fetch(`${WP_FEED}?per_page=40&orderby=date&order=desc&status=publish&_fields=id,date,date_gmt,modified_gmt,slug,link,title,content,meta`, { signal: AbortSignal.timeout(25000) }).catch(() => null);
  if (!res || !res.ok) return json({ ok: false, error: `WordPress feed ${res?.status ?? "unreachable"}` }, 502);
  const posts: Wp[] = await res.json().catch(() => []);
  if (!Array.isArray(posts)) return json({ ok: false, error: "bad feed" }, 502);

  const ids = posts.map((p) => Number(p.id)).filter(Boolean);
  const { data: known } = await db.rpc("wp_sync_known", { _ids: ids });
  const knownSet = new Set<number>((known as number[] | null) ?? []);
  const cutoff = Date.now() - 59 * 86400_000;
  // Dry runs can re-check posts already handled (test_ids) to compare the AI's filing with the manual one. Nothing is saved.
  const force = dryRun && Array.isArray(body?.test_ids) ? new Set<number>(body.test_ids.map(Number)) : null;
  const fresh = posts.filter((p) => (force ? force.has(Number(p.id)) : !knownSet.has(Number(p.id))) && Date.parse(`${p.date_gmt}Z`) > cutoff)
    .sort((a, b) => Number(a.id) - Number(b.id)).slice(0, MAX_PER_RUN);
  if (!fresh.length) return json({ ok: true, found: 0 });

  const runId = dryRun ? null : (await db.rpc("wp_sync_log", { _id: null, _found: fresh.length, _result: null, _error: null })).data;

  try {
    const rows = fresh.map((p) => ({
      id: Number(p.id), date: p.date, date_gmt: p.date_gmt, modified_gmt: p.modified_gmt, slug: p.slug, link: p.link,
      title: p.title?.rendered ?? "", content: p.content?.rendered ?? "",
      meta: Object.fromEntries(META_KEYS.map((k) => [k, p.meta?.[k] ?? ""])),
    }));

    // 2. AI mapping (category, area, pay, job type)
    const { data: cats } = await db.from("job_categories").select("slug, name, job_subcategories(slug, name, active)").eq("active", true);
    const catMap = new Map<string, Set<string>>((cats ?? []).map((c: { slug: string; job_subcategories: { slug: string; active: boolean }[] }) =>
      [c.slug, new Set(c.job_subcategories.filter((s) => s.active).map((s) => s.slug))]));
    const catList = (cats ?? []).map((c: { slug: string; job_subcategories: { slug: string; active: boolean }[] }) =>
      `${c.slug}: ${c.job_subcategories.filter((s) => s.active).map((s) => s.slug).join(", ")}`).join("\n");

    const system = `You file job posts for JobsAnytime, a job board for Jewish communities in the US. For EACH post return one object.
Return ONLY JSON: {"jobs":[{"id":number,"skip_reason":string|null,"title_fix":string|null,"category_slug":string,"subcategory_slug":string|null,
"employment_type":"${EMPLOYMENT.join("|")}","work_arrangement":"${ARRANGEMENT.join("|")}","city":string|null,"state":"2-letter"|null,"market_slug":string|null,
"salary_min":number|null,"salary_max":number|null,"salary_period":"${PERIODS.join("|")}"|null}]}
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
- salary: only numbers that are stated. "$75K" -> 75000/75000/year. "$28-35/hr" -> 28/35/hour. One number = min and max. Commission only or no pay stated -> all null.`;
    const user = JSON.stringify(rows.map((r) => ({ id: r.id, title: plain(r.title), location: r.meta.location, salary: r.meta.salary, job_type: r.meta.job_type, text: plain(r.content).slice(0, 1500) })));

    const key = Deno.env.get("OPENAI_API_KEY");
    if (!key) throw new Error("OPENAI_API_KEY missing");
    let content: string | null = null;
    for (const model of ["gpt-4.1-mini", "gpt-5-mini"]) {
      const payload: Record<string, unknown> = { model, temperature: 0, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: user }] };
      if (model.startsWith("gpt-5")) { payload.reasoning_effort = "minimal"; delete payload.temperature; }
      const ai = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(90000) }).catch(() => null);
      if (ai?.ok) { content = (await ai.json())?.choices?.[0]?.message?.content ?? null; if (content) break; }
    }
    if (!content) throw new Error("AI unavailable");
    const out = JSON.parse(content);
    const byId = new Map<number, Record<string, unknown>>((Array.isArray(out?.jobs) ? out.jobs : []).map((j: Record<string, unknown>) => [Number(j.id), j]));

    const num = (v: unknown) => (typeof v === "number" && isFinite(v) && v > 0 && v < 10_000_000 ? Math.round(v * 100) / 100 : null);
    const str = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
    const payload = rows.map((w) => {
      const a = byId.get(w.id);
      if (!a) return null; // AI missed it: try again next run
      if (str(a.skip_reason, 200) || plain(w.content).length < 20) return { wp: w, map: null, skip_reason: str(a.skip_reason, 200) ?? "empty post" };
      let cat = typeof a.category_slug === "string" && catMap.has(a.category_slug) ? a.category_slug : "other";
      let sub = typeof a.subcategory_slug === "string" && catMap.get(cat)?.has(a.subcategory_slug) ? a.subcategory_slug : null;
      if (cat === "other") sub = catMap.get("other")?.has("other") ? "other" : null;
      let min = num(a.salary_min), max = num(a.salary_max);
      if (min !== null && max === null) max = min;
      if (max !== null && min === null) min = max;
      if (min !== null && max !== null && min > max) [min, max] = [max, min];
      const period = min !== null && typeof a.salary_period === "string" && PERIODS.includes(a.salary_period) ? a.salary_period : null;
      const state = typeof a.state === "string" && /^[A-Za-z]{2}$/.test(a.state.trim()) ? a.state.trim().toUpperCase() : null;
      return {
        wp: w, skip_reason: null,
        map: {
          category_slug: cat, subcategory_slug: sub,
          employment_type: typeof a.employment_type === "string" && EMPLOYMENT.includes(a.employment_type) ? a.employment_type : "full_time",
          work_arrangement: typeof a.work_arrangement === "string" && ARRANGEMENT.includes(a.work_arrangement) ? a.work_arrangement : "on_site",
          city: str(a.city, 80), state, market_slug: typeof a.market_slug === "string" && MARKET_SLUGS.has(a.market_slug) ? a.market_slug : null,
          salary_min: period ? min : null, salary_max: period ? max : null, salary_period: period,
          title_fix: str(a.title_fix, 120),
        },
      };
    }).filter(Boolean);

    if (dryRun) return json({ ok: true, dry_run: true, found: fresh.length, payload: payload.map((p) => ({ id: p!.wp.id, title: plain(p!.wp.title), skip: p!.skip_reason, map: p!.map })) });

    const { data: result, error } = await db.rpc("wp_sync_apply", { _rows: payload });
    if (error) throw new Error(error.message);
    await db.rpc("wp_sync_log", { _id: runId, _found: fresh.length, _result: result, _error: null });
    return json({ ok: true, found: fresh.length, result });
  } catch (e) {
    const msg = String((e as Error)?.message ?? e).slice(0, 500);
    if (runId) await db.rpc("wp_sync_log", { _id: runId, _found: fresh.length, _result: null, _error: msg });
    return json({ ok: false, error: msg }, 500);
  }
});
