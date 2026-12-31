import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// v14 (Dec 31, item 2): { action: "refresh_jobs", token } (cron) -> reads every Recruiterflow job page slowly, stores a compact
//   copy (ats_store_ext_jobs) and runs ats_auto_link. Closed Recruiterflow job -> applicant "held" (re-sent when re-linked).
//   Resume is attached before add-to-job. "jobs" uses the full stored list (Recruiterflow ignores only_open, 100 per page).
// v13 Dec 26: Recruiterflow 409 "already exists" -> reuse the existing candidate and add to the job (Aron #3/#5).
// ATS connect: sends JobsAnytime applicants to the employer's own Crelate or Recruiterflow account.
//   { sync_id }          -> send one queued applicant (called by the database on apply / "Send to ATS" / retries; safe to call twice)
//   { action: "test" }   -> employer: check the saved API key with the ATS; saves OK / error and the account name
//   { action: "jobs" }   -> employer: open jobs in their ATS, for linking a JobsAnytime job to an ATS job
// Keys are read from the database vault with the service role only; they are never returned to the browser.
// API references: Recruiterflow https://recruiterflow.com/swagger.yml (header RF-Api-Key, api.recruiterflow.com/api/external/...)
//                 Crelate https://app.crelate.com/api3/docs (header X-Api-Key, app.crelate.com/api3/...)
const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const RF = "https://api.recruiterflow.com/api/external";
const CR = "https://app.crelate.com/api3";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
type Prov = "crelate" | "recruiterflow";
// deno-lint-ignore no-explicit-any
type Any = any;

class AtsError extends Error {
  constructor(message: string, public retry: boolean, public status = 0, public data: Any = null) { super(message); }
}
// The linked ATS job is closed: keep the applicant waiting ("held") instead of failing; re-sent when the job is re-linked.
class HeldError extends Error {}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function shortText(v: unknown, n = 160) {
  return String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
}

function atsMessage(prov: Prov, body: Any): string {
  if (!body) return "";
  if (prov === "crelate") {
    const e = Array.isArray(body?.Errors) ? body.Errors[0] : null;
    return shortText(e?.Message ?? e?.message ?? body?.Message ?? body?.message ?? "");
  }
  return shortText(body?.message ?? body?.error ?? body?.errors ?? body?.RESULT ?? "");
}

async function atsCall(prov: Prov, key: string, method: "GET" | "POST", path: string, opts: { body?: unknown; form?: FormData } = {}) {
  const headers: Record<string, string> = prov === "recruiterflow" ? { "RF-Api-Key": key } : { "X-Api-Key": key };
  headers["Accept"] = "application/json";
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(opts.body); }
  let res: Response;
  try {
    res = await fetch((prov === "recruiterflow" ? RF : CR) + path, { method, headers, body, signal: AbortSignal.timeout(25_000) });
  } catch (_e) {
    throw new AtsError(`Couldn't reach ${prov === "crelate" ? "Crelate" : "Recruiterflow"}. Will try again.`, true);
  }
  const text = await res.text();
  let data: Any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (res.ok) return data;
  const name = prov === "crelate" ? "Crelate" : "Recruiterflow";
  if (res.status === 401 || res.status === 403) throw new AtsError(`${name} didn't accept the API key. Paste a new key in Settings > ATS.`, false);
  if (res.status === 429) throw new AtsError(`${name} is busy right now (too many requests). Will try again.`, true);
  if (res.status >= 500) throw new AtsError(`${name} had a problem (${res.status}). Will try again.`, true);
  const msg = atsMessage(prov, data) || shortText(text, 120);
  throw new AtsError(`${name} refused the data (${res.status})${msg ? ": " + msg : ""}`, false, res.status, data);
}

function splitName(full: string | null | undefined) {
  const parts = String(full ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { first: "Applicant", last: "-" };
  if (parts.length === 1) return { first: parts[0], last: "-" };
  return { first: parts[0], last: parts.slice(1).join(" ") };
}

async function resumeBlob(svc: Any, path: string | null, fullName: string | null) {
  if (!path) return null;
  const { data, error } = await svc.storage.from("resumes").download(path);
  if (error || !data) return null;
  const ext = (path.split(".").pop() || "pdf").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "pdf";
  const safe = String(fullName ?? "Applicant").replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "Applicant";
  return { blob: data as Blob, name: `${safe}-resume.${ext}` };
}

// ---------- Recruiterflow ----------
async function sendRecruiterflow(svc: Any, w: Any): Promise<{ id: string; warning: string | null }> {
  const c = w.candidate ?? {};
  let id: string | null = w.external_candidate_id ?? null;
  let created = false;
  if (!id) {
    const body: Record<string, unknown> = {
      name: shortText(c.full_name, 120) || "Applicant",
      source: "JobsAnytime",
      tags: ["JobsAnytime"],
    };
    if (c.email) body.email = [{ email: c.email, is_primary: 1 }];
    if (c.city || c.state) body.location = { city: c.city ?? "", state: c.state ?? "", country: "United States" };
    if (c.headline) body.title = shortText(c.headline, 120);
    if (Array.isArray(c.skills) && c.skills.length) body.skills = c.skills.slice(0, 20);
    try {
      const r = await atsCall("recruiterflow", w.key, "POST", "/candidate/add", { body });
      const newId = r?.data?.id ?? r?.id;
      if (newId === undefined || newId === null) throw new AtsError("Recruiterflow didn't return the new candidate id.", false);
      id = String(newId);
      created = true;
      w._created_id = id; // kept even if a later step fails, so a retry never creates a duplicate
    } catch (e) {
      // Dec 26 (Aron #3): the person is already in Recruiterflow (same email, 409). Use that candidate and add them
      // to this job instead of failing. Recruiterflow documents no lookup by email, so: id in the error body, else search.
      if (!(e instanceof AtsError) || e.status !== 409 || !c.email) throw e;
      const found = existingIdFrom(e.data) ?? await findRecruiterflowByEmail(w.key, String(c.email));
      if (!found) throw new AtsError("Already in your Recruiterflow with this email, so it wasn't added again. Open the candidate there and add them to the job.", false);
      id = found;
      w._created_id = id;
    }
  }
  const warnings: string[] = [];
  // Resume first: if adding to the job fails later, the retry reuses this candidate (created = false) and would skip it.
  if (created) {
    const file = await resumeBlob(svc, c.resume_path ?? null, c.full_name);
    if (file) {
      const form = new FormData();
      form.append("id", String(id));
      form.append("file_name", file.name);
      form.append("files", file.blob, file.name);
      try { await atsCall("recruiterflow", w.key, "POST", "/candidate/file/add", { form }); }
      catch (e) { warnings.push("Resume not attached: " + (e as Error).message); }
    } else if (c.resume_path) warnings.push("Resume file couldn't be read, so it wasn't attached.");
  }
  if (w.external_job_id) {
    if (!/^\d+$/.test(String(w.external_job_id))) throw new AtsError("The linked Recruiterflow job id must be a number. Link the job again.", false);
    try {
      await atsCall("recruiterflow", w.key, "POST", "/candidate/add-to-job", { body: { id: Number(id), job_id: Number(w.external_job_id), applied: 1 } });
    } catch (e) {
      if (e instanceof AtsError && /closed job/i.test(e.message)) {
        throw new HeldError("The linked Recruiterflow job is closed. This applicant is waiting and will be sent when the job is linked to an open Recruiterflow job.");
      }
      if (!(e instanceof AtsError) || !/already/i.test(e.message)) throw e;
    }
  } else warnings.push("Not linked to a Recruiterflow job, so the candidate was added without a job.");
  return { id, warning: warnings.join(" ") || null };
}

// An existing candidate id in a Recruiterflow duplicate (409) response, if it carries one.
function existingIdFrom(data: Any): string | null {
  const pick = (o: Any) => o && (o.candidate_id ?? o.existing_id ?? o.existing_candidate_id ?? o.id);
  const v = pick(data?.data) ?? pick(data) ?? (Array.isArray(data?.data) ? pick(data.data[0]) : null);
  return v !== undefined && v !== null && /^\d+$/.test(String(v)) ? String(v) : null;
}
// Look the candidate up by email with candidate/search (several filter spellings; read-only).
async function findRecruiterflowByEmail(key: string, email: string): Promise<string | null> {
  const want = email.trim().toLowerCase();
  const shapes = [
    { key: "email", filter_type: "is", value: email },
    { key: "email", filter_type: "contains", value: email },
    { key: "email", value: email },
  ];
  for (const f of shapes) {
    try {
      const r = await atsCall("recruiterflow", key, "POST", "/candidate/search", { body: { conjunction: "AND", filters: [f], current_page: 1, items_per_page: 5 } });
      const rows: Any[] = Array.isArray(r?.data) ? r.data : Array.isArray(r?.data?.candidates) ? r.data.candidates : [];
      for (const row of rows) {
        const emails = JSON.stringify(row?.email ?? row?.emails ?? row?.contact ?? "").toLowerCase();
        if (row?.id != null && emails.includes(want)) return String(row.id);
      }
    } catch (_e) { /* try the next shape */ }
  }
  return null;
}

// ---------- Crelate ----------
async function sendCrelate(svc: Any, w: Any): Promise<{ id: string; warning: string | null }> {
  const c = w.candidate ?? {};
  let id: string | null = w.external_candidate_id ?? null;
  let created = false;
  if (!id && c.email) {
    const r = await atsCall("crelate", w.key, "GET", `/contacts/search?query=${encodeURIComponent(c.email)}&limit=5`);
    const hits = Array.isArray(r?.Data) ? r.Data.filter((x: Any) => x?.Id) : [];
    if (hits.length === 1) id = String(hits[0].Id);
  }
  if (!id) {
    const n = splitName(c.full_name);
    const entity: Record<string, unknown> = { FirstName: n.first.slice(0, 60), LastName: n.last.slice(0, 60) };
    if (c.email) entity.EmailAddresses_Personal = { Value: c.email, IsPrimary: true };
    if (c.phone) entity.PhoneNumbers_Mobile = { Value: c.phone, IsPrimary: true };
    if (c.city || c.state) entity.Addresses_Home = { City: c.city ?? null, State: c.state ?? null, IsPrimary: true };
    if (c.headline) entity.CurrentPosition = { JobTitle: shortText(c.headline, 120), IsPrimary: true };
    const lines = ["Applied on JobsAnytime" + (w.job_title ? ` for: ${shortText(w.job_title, 120)}` : ".")];
    if (typeof c.years_experience === "number") lines.push(`Experience: ${c.years_experience} years`);
    if (Array.isArray(c.skills) && c.skills.length) lines.push("Skills: " + c.skills.slice(0, 20).join(", "));
    entity.Description = lines.join("\n");
    const r = await atsCall("crelate", w.key, "POST", "/contacts", { body: { entity } });
    const newId = typeof r?.Data === "string" ? r.Data : r?.Data?.Id;
    if (!newId) throw new AtsError("Crelate didn't return the new contact id.", false);
    id = String(newId);
    created = true;
    w._created_id = id; // kept even if a later step fails, so a retry never creates a duplicate
  }
  const warnings: string[] = [];
  if (w.external_job_id) {
    if (!UUID.test(String(w.external_job_id))) throw new AtsError("The linked Crelate job id isn't valid. Link the job again.", false);
    try {
      await atsCall("crelate", w.key, "POST", `/jobs/${w.external_job_id}/contact/${id}`, { body: {} });
    } catch (e) {
      if (!(e instanceof AtsError) || !/already|exists/i.test(e.message)) throw e;
    }
  } else warnings.push("Not linked to a Crelate job, so the contact was added without a job.");
  if (created) {
    const file = await resumeBlob(svc, c.resume_path ?? null, c.full_name);
    if (file) {
      const form = new FormData();
      form.append("file", file.blob, file.name);
      form.append("entity", new Blob([JSON.stringify({ FileName: file.name })], { type: "application/json" }));
      try {
        await atsCall("crelate", w.key, "POST", `/artifacts/primary?target_entity_name=contacts&target_record_id=${encodeURIComponent(id)}`, { form });
      } catch (e) { warnings.push("Resume not attached: " + (e as Error).message); }
    } else if (c.resume_path) warnings.push("Resume file couldn't be read, so it wasn't attached.");
  }
  return { id, warning: warnings.join(" ") || null };
}

// ---------- employer actions ----------
async function employerContext(req: Request) {
  const user = createClient(URL_, ANON, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
  const { data: u } = await user.auth.getUser();
  if (!u?.user) return { error: json({ ok: false, error: "Please sign in again." }, 401) };
  const { data: st, error } = await user.rpc("employer_ats_status");
  if (error) return { error: json({ ok: false, error: error.message }, 400) };
  if (!st?.connected) return { error: json({ ok: false, error: "Connect your ATS first." }, 400) };
  return { status: st as Any, user };
}

async function testConnection(svc: Any, companyId: string) {
  const { data: sec } = await svc.rpc("ats_secret", { _company_id: companyId });
  if (!sec?.key) return { ok: false, message: "No key saved." };
  const prov = sec.provider as Prov;
  try {
    let label = "";
    if (prov === "recruiterflow") {
      const r = await atsCall(prov, sec.key, "GET", "/user/list");
      const list = Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : [];
      const first = list[0] ?? {};
      label = shortText(first.name || [first.first_name, first.last_name].filter(Boolean).join(" ") || first.email || "", 80) || "Recruiterflow account";
      if (list.length > 1) label += ` (+${list.length - 1} users)`;
    } else {
      const r = await atsCall(prov, sec.key, "GET", "/users/self");
      const d = r?.Data ?? r ?? {};
      label = shortText(d.FullName ?? d.Email ?? "", 80) || "Crelate account";
    }
    await svc.rpc("ats_set_status", { _company_id: companyId, _ok: true, _message: "Connected", _label: label });
    return { ok: true, message: "Connected", account_label: label };
  } catch (e) {
    const msg = e instanceof AtsError ? e.message : "Couldn't check the key right now.";
    await svc.rpc("ats_set_status", { _company_id: companyId, _ok: false, _message: msg, _label: null });
    return { ok: false, message: msg };
  }
}

async function listJobs(svc: Any, companyId: string, user: Any) {
  const { data: sec } = await svc.rpc("ats_secret", { _company_id: companyId });
  if (!sec?.key) return { ok: false, error: "No key saved." };
  const prov = sec.provider as Prov;
  try {
    if (prov === "recruiterflow") {
      // Full open list from the stored copy (refreshed every 30 min); live page 1 only if nothing is stored yet.
      const { data: stored } = await user.rpc("employer_ats_ext_jobs");
      if (Array.isArray(stored) && stored.length) {
        return { ok: true, jobs: stored.map((j: Any) => ({ id: String(j.id), name: shortText(j.name, 200), location: null })) };
      }
      const r = await atsCall(prov, sec.key, "GET", "/job/list?items_per_page=100&current_page=1");
      const list = (Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : []).filter((j: Any) => j?.is_open !== false);
      return { ok: true, jobs: list.filter((j: Any) => j?.id !== undefined).map((j: Any) => ({
        id: String(j.id), name: shortText(j.name ?? j.title ?? `Job ${j.id}`, 200),
        location: shortText([j.locations?.[0]?.city, j.locations?.[0]?.state].filter(Boolean).join(", "), 80) || null,
      })) };
    }
    const r = await atsCall(prov, sec.key, "GET", "/jobs?open=true&limit=100");
    const list = Array.isArray(r?.Data) ? r.Data : [];
    return { ok: true, jobs: list.filter((j: Any) => j?.Id).map((j: Any) => ({ id: String(j.Id), name: shortText(j.Name ?? "Job", 200), location: null })) };
  } catch (e) {
    return { ok: false, error: e instanceof AtsError ? e.message : "Couldn't load jobs right now." };
  }
}

// ---------- cron: refresh the stored Recruiterflow job list + auto-link ----------
async function refreshCompany(svc: Any, companyId: string) {
  const { data: sec } = await svc.rpc("ats_secret", { _company_id: companyId });
  if (!sec?.key || sec.provider !== "recruiterflow") return { company_id: companyId, ok: false, error: "No Recruiterflow key." };
  const jobs: Any[] = [];
  let complete = false;
  for (let page = 1; page <= 60; page++) {
    let r: Any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try { r = await atsCall("recruiterflow", sec.key, "GET", `/job/list?items_per_page=100&current_page=${page}`); break; }
      catch (e) {
        if (e instanceof AtsError && e.retry && attempt < 2) { await sleep(8000 * (attempt + 1)); continue; }
        r = null; break;
      }
    }
    if (r === null) break; // stop; store what we have without closing missing jobs
    const list: Any[] = Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : [];
    for (const j of list) {
      if (j?.id === undefined || j?.id === null) continue;
      jobs.push({
        id: String(j.id), title: shortText(j.title ?? j.name, 300), name: shortText(j.name ?? j.title, 300),
        is_open: j.is_open !== false && j.is_open !== 0,
        team: (Array.isArray(j.hiring_team) ? j.hiring_team : []).map((h: Any) => h?.email).filter(Boolean).slice(0, 20),
        salary_min: j.salary_range_start ?? null, salary_max: j.salary_range_end ?? null,
      });
    }
    if (list.length < 100) { complete = true; break; }
    await sleep(700);
  }
  if (!jobs.length) return { company_id: companyId, ok: false, error: "No jobs read from Recruiterflow." };
  const { data: stored, error: e1 } = await svc.rpc("ats_store_ext_jobs", { _company_id: companyId, _jobs: jobs, _complete: complete });
  if (e1) return { company_id: companyId, ok: false, error: e1.message };
  if (!complete) return { company_id: companyId, ok: false, stored, error: "Partial read; matching skipped this round." };
  const { data: summary, error: e2 } = await svc.rpc("ats_auto_link", { _company_id: companyId });
  if (e2) return { company_id: companyId, ok: false, stored, error: e2.message };
  return { company_id: companyId, ok: true, read: jobs.length, open: jobs.filter((j) => j.is_open).length, summary };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  const body = await req.json().catch(() => ({}));
  const svc = createClient(URL_, SERVICE, { auth: { persistSession: false } });

  if (body?.action === "refresh_jobs") {
    const { data: okTok } = await svc.rpc("ats_cron_token_ok", { _t: String(body?.token ?? "") });
    if (okTok !== true) return json({ ok: false, error: "Not allowed." }, 403);
    const { data: list } = await svc.rpc("ats_refresh_companies");
    const ids: string[] = (Array.isArray(list) ? list : []).map((r: Any) => String(r.company_id ?? r))
      .filter((id) => UUID.test(id) && (!body?.company_id || id === String(body.company_id)));
    const results = [];
    for (const id of ids) {
      try { results.push(await refreshCompany(svc, id)); }
      catch (e) { results.push({ company_id: id, ok: false, error: String((e as Error)?.message ?? e).slice(0, 160) }); }
    }
    console.log("refresh_jobs", JSON.stringify(results).slice(0, 900));
    return json({ ok: true, results });
  }

  if (body?.action === "test" || body?.action === "jobs") {
    const ctx = await employerContext(req);
    if ("error" in ctx) return ctx.error!;
    const companyId = String(ctx.status.company_id);
    return json(body.action === "test" ? await testConnection(svc, companyId) : await listJobs(svc, companyId, ctx.user));
  }

  // Send one queued applicant
  const syncId = String(body?.sync_id ?? "");
  if (!UUID.test(syncId)) return json({ ok: false, error: "Unknown action." }, 400);
  const { data: w, error } = await svc.rpc("ats_claim", { _sync_id: syncId });
  if (error) { console.error("claim", error.message); return json({ ok: false }, 500); }
  if (!w) return json({ ok: true, skipped: true });
  try {
    const out = w.provider === "recruiterflow" ? await sendRecruiterflow(svc, w) : await sendCrelate(svc, w);
    await svc.rpc("ats_finish", { _sync_id: syncId, _ok: true, _error: null, _warning: out.warning, _external_candidate_id: out.id });
    return json({ ok: true, sent: true });
  } catch (e) {
    if (e instanceof HeldError) {
      await svc.rpc("ats_finish", { _sync_id: syncId, _ok: false, _error: e.message, _warning: null, _external_candidate_id: w._created_id ?? w.external_candidate_id ?? null });
      await svc.from("ats_syncs").update({ status: "held", last_error: e.message, updated_at: new Date().toISOString() }).eq("id", syncId).in("status", ["queued", "failed"]);
      return json({ ok: true, held: true });
    }
    const msg = e instanceof AtsError ? e.message : "Unexpected problem while sending. Will try again.";
    if (!(e instanceof AtsError)) console.error("ats-sync", String((e as Error)?.message ?? e).slice(0, 200));
    // Errors that won't fix themselves (bad key, refused data) stop retrying straight away.
    if (e instanceof AtsError && !e.retry) {
      await svc.rpc("ats_finish", { _sync_id: syncId, _ok: false, _error: msg, _warning: null, _external_candidate_id: w._created_id ?? null });
      await svc.from("ats_syncs").update({ status: "failed" }).eq("id", syncId).eq("status", "queued");
      if (/didn't accept the API key/.test(msg)) await svc.rpc("ats_set_status", { _company_id: w.company_id, _ok: false, _message: msg, _label: null });
    } else {
      await svc.rpc("ats_finish", { _sync_id: syncId, _ok: false, _error: msg, _warning: null, _external_candidate_id: w._created_id ?? null });
    }
    return json({ ok: false, error: msg });
  }
});

