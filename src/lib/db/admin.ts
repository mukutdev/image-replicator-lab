import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { rangeOrEmpty, unwrap } from "./errors";
import { pageRange, type JobStatus } from "./types";
import { rejectionReasonSchema } from "@/lib/job-review";

const uuid = z.string().uuid();

export async function approveJob(jobId: string) {
  unwrap(await supabase.rpc("admin_approve_job", { _job_id: uuid.parse(jobId) }));
}
export async function rejectJob(jobId: string, why: string) {
  unwrap(await supabase.rpc("admin_reject_job", { _job_id: uuid.parse(jobId), _reason: rejectionReasonSchema.parse(why) }));
}
export async function closeJob(jobId: string, why?: string) {
  unwrap(await supabase.rpc("admin_close_job", { _job_id: uuid.parse(jobId), ...(why?.trim() ? { _reason: why.trim().slice(0, 500) } : {}) }));
}
export async function setSuspended(userId: string, suspended: boolean) {
  unwrap(await supabase.rpc("admin_set_suspended", { _user_id: uuid.parse(userId), _suspended: suspended }));
}

export type DemoCounts = { jobs: number; companies: number; accounts?: number };
export async function demoDataCounts(): Promise<DemoCounts> {
  return unwrap(await supabase.rpc("admin_demo_data_counts")) as unknown as DemoCounts;
}
export async function deleteDemoData(): Promise<DemoCounts> {
  return unwrap(await supabase.rpc("admin_delete_demo_data")) as unknown as DemoCounts;
}

export async function listJobsForAdmin(status?: JobStatus, page = 1) {
  const { from, to } = pageRange(page);
  let q = supabase
    .from("jobs")
    .select("id, slug, title, status, post_type, city, state, created_at, is_demo, company:companies(name, slug)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);
  if (status) q = q.eq("status", status);
  const res = await q;
  return rangeOrEmpty(res);
}

export async function listUsers(page = 1) {
  const { from, to } = pageRange(page);
  const res = await supabase
    .from("profiles")
    .select("id, email, full_name, suspended, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);
  return rangeOrEmpty(res);
}

export async function listAuditLog(page = 1) {
  const { from, to } = pageRange(page);
  const res = await supabase
    .from("audit_log")
    .select("id, actor_id, action, target_type, target_id, details, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);
  return rangeOrEmpty(res);
}

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); };
const like = (q: string) => `%${q.trim().slice(0, 100).replace(/[%_,()]/g, " ")}%`;

/** Real "Needs attention" counts. */
export async function attentionCounts() {
  const today = startOfToday();
  const [pending, users, apps] = await Promise.all([
    supabase.from("jobs").select("id", { count: "exact", head: true }).eq("status", "pending_approval"),
    supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", today),
    supabase.from("applications").select("id", { count: "exact", head: true }).gte("created_at", today),
  ]);
  unwrap(pending); unwrap(users); unwrap(apps);
  return { pendingJobs: pending.count ?? 0, newUsersToday: users.count ?? 0, applicationsToday: apps.count ?? 0 };
}

export type AdminJobFilters = { q?: string; status?: JobStatus | ""; sample?: "" | "sample" | "real"; page?: number; jobId?: string };
export async function searchJobsForAdmin(f: AdminJobFilters = {}) {
  const { from, to } = pageRange(f.page ?? 1);
  let q = supabase
    .from("jobs")
    .select("id, slug, title, status, post_type, paid_at, city, state, created_at, expires_at, is_demo, ai_written, rejection_reason, created_by, company:companies(name, slug, owner_id), applications(count)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);
  if (f.status) q = q.eq("status", f.status);
  if (f.jobId) q = q.eq("id", uuid.parse(f.jobId));
  if (f.sample === "sample") q = q.eq("is_demo", true);
  if (f.sample === "real") q = q.eq("is_demo", false);
  if (f.q?.trim()) q = q.ilike("title", like(f.q));
  const res = await q;
  return rangeOrEmpty(res);
}
export async function deleteJobAsAdmin(jobId: string) {
  const res = await supabase.from("jobs").delete().eq("id", uuid.parse(jobId)).select("id");
  unwrap(res);
  if (!res.data?.length) throw new Error("This job couldn't be deleted. It may have applications — close it instead.");
}

/** Users with a given role, newest first; search by name or email and filter by status, across all pages. */
export async function listUsersByRole(role: "candidate" | "employer", search = "", page = 1, status: "" | "active" | "suspended" | "removed" = "") {
  const { from, to } = pageRange(page);
  // Embed the role through a filter on profiles ids: fetch matching role ids in batches (no cap).
  const roleIds: string[] = [];
  for (let off = 0; off < 100_000; off += 1000) {
    const b = unwrap(await supabase.from("user_roles").select("user_id").eq("role", role).order("user_id").range(off, off + 999)) ?? [];
    roleIds.push(...b.map((r) => r.user_id));
    if (b.length < 1000) break;
  }
  if (!roleIds.length) return { rows: [], total: 0 };
  const rows: { id: string; email: string; full_name: string | null; phone: string | null; suspended: boolean; created_at: string; removed_at: string | null; is_admin: boolean }[] = [];
  const adminIds = new Set((unwrap(await supabase.from("user_roles").select("user_id").eq("role", "admin")) ?? []).map((r) => r.user_id));
  let total = 0;
  // Query profiles in id chunks so the URL stays short; filter + search run in the database.
  const chunks: string[][] = [];
  for (let i = 0; i < roleIds.length; i += 200) chunks.push(roleIds.slice(i, i + 200));
  const all: Omit<typeof rows[number], "is_admin">[] = [];
  for (const ids of chunks) {
    let q = supabase.from("profiles").select("id, email, full_name, phone, suspended, created_at, removed_at").in("id", ids);
    if (search.trim()) q = q.or(`email.ilike.${like(search)},full_name.ilike.${like(search)}`);
    if (status === "removed") q = q.not("removed_at", "is", null);
    else if (status) q = q.eq("suspended", status === "suspended").is("removed_at", null);
    all.push(...(unwrap(await q) ?? []));
  }
  all.sort((a, b) => b.created_at.localeCompare(a.created_at));
  total = all.length;
  rows.push(...all.slice(from, to + 1).map((u) => ({ ...u, is_admin: adminIds.has(u.id) })));
  return { rows, total };
}
export type AdminUser = Awaited<ReturnType<typeof listUsersByRole>>["rows"][number];

/** "How many employees?" answers for a page of employer accounts, keyed by user id (two small reads). */
export async function hiringNeedsFor(userIds: string[]) {
  const ids = userIds.map((id) => uuid.parse(id));
  if (!ids.length) return {} as Record<string, { n: number; at: string | null }>;
  const members = unwrap(await supabase.from("company_members").select("user_id, company_id").in("user_id", ids)) ?? [];
  const companyIds = [...new Set(members.map((m) => m.company_id))];
  if (!companyIds.length) return {};
  const companies = unwrap(await supabase.from("companies").select("id, hiring_headcount, hiring_headcount_at").in("id", companyIds).not("hiring_headcount", "is", null)) ?? [];
  const byCompany = new Map(companies.map((c) => [c.id, c]));
  const out: Record<string, { n: number; at: string | null }> = {};
  for (const m of members) { const c = byCompany.get(m.company_id); if (c?.hiring_headcount != null && !out[m.user_id]) out[m.user_id] = { n: c.hiring_headcount, at: c.hiring_headcount_at }; }
  return out;
}

export async function userDetails(userId: string, role: "candidate" | "employer") {
  const id = uuid.parse(userId);
  if (role === "candidate") {
    const [cp, apps] = await Promise.all([
      supabase.from("candidate_profiles").select("headline, city, state, resume_path, resume_file_name, visible_to_employers, share_contact").eq("user_id", id).maybeSingle(),
      supabase.from("applications").select("id", { count: "exact", head: true }).eq("candidate_id", id),
    ]);
    unwrap(apps);
    return { kind: "candidate" as const, profile: unwrap(cp), applications: apps.count ?? 0 };
  }
  const m = unwrap(await supabase.from("company_members").select("company_id, member_role").eq("user_id", id).limit(1).maybeSingle());
  if (!m) return { kind: "employer" as const, company: null, jobs: 0 };
  const [c, jobs] = await Promise.all([
    supabase.from("companies").select("id, name, slug, account_type, city, state, logo_url, hiring_headcount, hiring_headcount_at, trial_started_at, trial_ends_at, trial_positions").eq("id", m.company_id).maybeSingle(),
    supabase.from("jobs").select("id", { count: "exact", head: true }).eq("company_id", m.company_id),
  ]);
  unwrap(jobs);
  return { kind: "employer" as const, company: unwrap(c), jobs: jobs.count ?? 0 };
}

export async function listApplicationsForAdmin(f: { status?: string; page?: number; q?: string } = {}) {
  const { from, to } = pageRange(f.page ?? 1);
  let q = supabase
    .from("applications")
    .select("id, status, created_at, candidate_id, job:jobs(title, slug, is_demo, company:companies(name, slug))", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);
  if (f.status) q = q.eq("status", f.status as never);
  // Aron #55: search by job seeker name or email, job title or company.
  const term = (f.q ?? "").trim().replace(/[%,()*\\]/g, " ").replace(/\s+/g, " ").slice(0, 60);
  if (term) {
    const like = `%${term}%`;
    const [people, jobs, cos] = await Promise.all([
      supabase.from("profiles").select("id").or(`full_name.ilike.${like},email.ilike.${like}`).limit(200).then((r) => unwrap(r) ?? []),
      supabase.from("jobs").select("id").ilike("title", like).limit(200).then((r) => unwrap(r) ?? []),
      supabase.from("companies").select("id").ilike("name", like).limit(50).then((r) => unwrap(r) ?? []),
    ]);
    const coJobs = cos.length ? await supabase.from("jobs").select("id").in("company_id", cos.map((c) => c.id)).limit(500).then((r) => unwrap(r) ?? []) : [];
    const jobIds = [...new Set([...jobs, ...coJobs].map((j) => j.id))];
    const parts = [people.length ? `candidate_id.in.(${people.map((p) => p.id).join(",")})` : "", jobIds.length ? `job_id.in.(${jobIds.join(",")})` : ""].filter(Boolean);
    if (!parts.length) return { total: 0, rows: [] };
    q = q.or(parts.join(","));
  }
  const res = await q;
  const { rows } = rangeOrEmpty(res);
  const ids = [...new Set(rows.map((r) => r.candidate_id))];
  const [profs, resumes] = ids.length ? await Promise.all([
    supabase.from("profiles").select("id, full_name, email").in("id", ids).then((r) => unwrap(r) ?? []),
    supabase.from("candidate_profiles").select("user_id, resume_path, resume_file_name").in("user_id", ids).then((r) => unwrap(r) ?? []),
  ]) : [[], []];
  const byId = new Map(profs.map((p) => [p.id, p]));
  const resumeById = new Map(resumes.map((p) => [p.user_id, p]));
  return { total: res.count ?? 0, rows: rows.map((r) => ({ ...r, candidate: byId.get(r.candidate_id) ?? null, resume_path: resumeById.get(r.candidate_id)?.resume_path ?? null, resume_file_name: resumeById.get(r.candidate_id)?.resume_file_name ?? null })) };
}

export async function listAuditLogWithActors(f: { action?: string; page?: number } = {}) {
  const { from, to } = pageRange(f.page ?? 1);
  let q = supabase
    .from("audit_log")
    .select("id, actor_id, action, target_type, target_id, details, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);
  if (f.action) q = q.ilike("action", `${f.action.replace(/[%_]/g, "")}%`);
  const res = await q;
  const { rows } = rangeOrEmpty(res);
  const ids = [...new Set(rows.map((r) => r.actor_id).filter((x): x is string => !!x))];
  const profs = ids.length ? unwrap(await supabase.from("profiles").select("id, full_name, email").in("id", ids)) ?? [] : [];
  const byId = new Map(profs.map((p) => [p.id, p.full_name || p.email]));
  return { total: res.count ?? 0, rows: rows.map((r) => ({ ...r, actor: r.actor_id ? byId.get(r.actor_id) ?? "Unknown" : "System" })) };
}

export type DashboardStats = {
  totals: { jobs_live: number; jobs_pending: number; jobs_paused: number; jobs_drafts: number; jobs_posted_7d: number; applications: number; applications_7d: number; employers: number; candidates: number; signups_7d: number; companies: number; sample_jobs: number };
  applications_by_status: { applied: number; viewed: number; interview: number; hired: number; not_a_fit: number };
  daily: { date: string; jobs: number; applications: number; signups: number }[];
  top_categories: { category_slug: string; jobs: number }[];
  pending_jobs: { id: string; title: string; company: string | null; post_type: string; submitted_at: string; paid_at?: string | null }[];
  recent_applications: { id: string; job_title: string; company: string | null; candidate: string | null; status: string; created_at: string }[];
};
export async function dashboardStats(includeDemo: boolean, days = 30): Promise<DashboardStats> {
  const r = unwrap(await supabase.rpc("admin_dashboard_stats", { _days: days, _include_demo: includeDemo })) as unknown as Partial<DashboardStats> | null;
  return {
    totals: { jobs_live: 0, jobs_pending: 0, jobs_paused: 0, jobs_drafts: 0, jobs_posted_7d: 0, applications: 0, applications_7d: 0, employers: 0, candidates: 0, signups_7d: 0, companies: 0, sample_jobs: 0, ...(r?.totals ?? {}) },
    applications_by_status: { applied: 0, viewed: 0, interview: 0, hired: 0, not_a_fit: 0, ...(r?.applications_by_status ?? {}) },
    daily: r?.daily ?? [], top_categories: r?.top_categories ?? [], pending_jobs: r?.pending_jobs ?? [], recent_applications: r?.recent_applications ?? [],
  };
}


export type RemoveUserResult = { applications_withdrawn?: number; jobs_closed?: number; login_blocked?: boolean };
/** Toast text after admin-users remove; adds a support note when the sign-in block failed. */
export function removeUserMessage(r: RemoveUserResult): string {
  const a = r.applications_withdrawn ?? 0;
  const j = r.jobs_closed ?? 0;
  let msg = `User removed. ${a} open ${a === 1 ? "application" : "applications"} withdrawn, ${j} ${j === 1 ? "job" : "jobs"} closed.`;
  if (r.login_blocked === false) msg += " Sign-in block failed, please tell support.";
  return msg;
}
/** Permanently remove a user through the admin-users edge function (signed in as admin). Error text is shown as-is. */
export async function removeUser(userId: string, reason: string): Promise<RemoveUserResult> {
  const id = uuid.parse(userId);
  const { data, error } = await supabase.functions.invoke("admin-users", { body: { action: "remove", user_id: id, reason } });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    let text = "";
    if (ctx) { try { const b = (await ctx.clone().json()) as { error?: string; message?: string }; text = b.error ?? b.message ?? ""; } catch { /* no body */ } }
    throw new Error(text || error.message || "Couldn't remove this user.");
  }
  const d = (data ?? {}) as RemoveUserResult & { error?: string };
  if (d.error) throw new Error(d.error);
  return d;
}
