import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "./errors";
import { pageRange, type JobStatus } from "./types";

const uuid = z.string().uuid();
const reason = z.string().trim().min(1, "Please give a reason.").max(500);

export async function approveJob(jobId: string) {
  unwrap(await supabase.rpc("admin_approve_job", { _job_id: uuid.parse(jobId) }));
}
export async function rejectJob(jobId: string, why: string) {
  unwrap(await supabase.rpc("admin_reject_job", { _job_id: uuid.parse(jobId), _reason: reason.parse(why) }));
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
  return { rows: unwrap(res) ?? [], total: res.count ?? 0 };
}

export async function listUsers(page = 1) {
  const { from, to } = pageRange(page);
  const res = await supabase
    .from("profiles")
    .select("id, email, full_name, suspended, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);
  return { rows: unwrap(res) ?? [], total: res.count ?? 0 };
}

export async function listAuditLog(page = 1) {
  const { from, to } = pageRange(page);
  const res = await supabase
    .from("audit_log")
    .select("id, actor_id, action, target_type, target_id, details, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);
  return { rows: unwrap(res) ?? [], total: res.count ?? 0 };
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

export type AdminJobFilters = { q?: string; status?: JobStatus | ""; sample?: "" | "sample" | "real"; page?: number };
export async function searchJobsForAdmin(f: AdminJobFilters = {}) {
  const { from, to } = pageRange(f.page ?? 1);
  let q = supabase
    .from("jobs")
    .select("id, slug, title, status, post_type, city, state, created_at, expires_at, is_demo, rejection_reason, company:companies(name, slug), applications(count)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);
  if (f.status) q = q.eq("status", f.status);
  if (f.sample === "sample") q = q.eq("is_demo", true);
  if (f.sample === "real") q = q.eq("is_demo", false);
  if (f.q?.trim()) q = q.ilike("title", like(f.q));
  const res = await q;
  return { rows: unwrap(res) ?? [], total: res.count ?? 0 };
}
export async function deleteJobAsAdmin(jobId: string) {
  const res = await supabase.from("jobs").delete().eq("id", uuid.parse(jobId)).select("id");
  unwrap(res);
  if (!res.data?.length) throw new Error("This job couldn't be deleted. It may have applications — close it instead.");
}

/** Users with a given role, newest first; search by name or email. */
export async function listUsersByRole(role: "candidate" | "employer", search = "", page = 1) {
  const { from, to } = pageRange(page);
  let ids: string[] | null = null;
  if (search.trim()) {
    const m = unwrap(await supabase.from("profiles").select("id").or(`email.ilike.${like(search)},full_name.ilike.${like(search)}`).limit(500)) ?? [];
    ids = m.map((x) => x.id);
    if (!ids.length) return { rows: [], total: 0 };
  }
  let rq = supabase.from("user_roles").select("user_id, created_at", { count: "exact" }).eq("role", role).order("created_at", { ascending: false }).range(from, to);
  if (ids) rq = rq.in("user_id", ids);
  const roles = await rq;
  const list = unwrap(roles) ?? [];
  if (!list.length) return { rows: [], total: roles.count ?? 0 };
  const profs = unwrap(await supabase.from("profiles").select("id, email, full_name, phone, suspended, created_at").in("id", list.map((r) => r.user_id))) ?? [];
  const byId = new Map(profs.map((p) => [p.id, p]));
  return {
    total: roles.count ?? 0,
    rows: list.map((r) => byId.get(r.user_id)).filter((p): p is NonNullable<typeof p> => !!p),
  };
}
export type AdminUser = Awaited<ReturnType<typeof listUsersByRole>>["rows"][number];

export async function userDetails(userId: string, role: "candidate" | "employer") {
  const id = uuid.parse(userId);
  if (role === "candidate") {
    const [cp, apps] = await Promise.all([
      supabase.from("candidate_profiles").select("headline, city, state, resume_path, visible_to_employers, share_contact").eq("user_id", id).maybeSingle(),
      supabase.from("applications").select("id", { count: "exact", head: true }).eq("candidate_id", id),
    ]);
    unwrap(apps);
    return { kind: "candidate" as const, profile: unwrap(cp), applications: apps.count ?? 0 };
  }
  const m = unwrap(await supabase.from("company_members").select("company_id, member_role").eq("user_id", id).limit(1).maybeSingle());
  if (!m) return { kind: "employer" as const, company: null, jobs: 0 };
  const [c, jobs] = await Promise.all([
    supabase.from("companies").select("name, slug, account_type, city, state").eq("id", m.company_id).maybeSingle(),
    supabase.from("jobs").select("id", { count: "exact", head: true }).eq("company_id", m.company_id),
  ]);
  unwrap(jobs);
  return { kind: "employer" as const, company: unwrap(c), jobs: jobs.count ?? 0 };
}

export async function listApplicationsForAdmin(f: { status?: string; page?: number } = {}) {
  const { from, to } = pageRange(f.page ?? 1);
  let q = supabase
    .from("applications")
    .select("id, status, created_at, candidate_id, job:jobs(title, slug, is_demo, company:companies(name, slug))", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);
  if (f.status) q = q.eq("status", f.status as never);
  const res = await q;
  const rows = unwrap(res) ?? [];
  const ids = [...new Set(rows.map((r) => r.candidate_id))];
  const profs = ids.length ? unwrap(await supabase.from("profiles").select("id, full_name, email").in("id", ids)) ?? [] : [];
  const byId = new Map(profs.map((p) => [p.id, p]));
  return { total: res.count ?? 0, rows: rows.map((r) => ({ ...r, candidate: byId.get(r.candidate_id) ?? null })) };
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
  const rows = unwrap(res) ?? [];
  const ids = [...new Set(rows.map((r) => r.actor_id).filter((x): x is string => !!x))];
  const profs = ids.length ? unwrap(await supabase.from("profiles").select("id, full_name, email").in("id", ids)) ?? [] : [];
  const byId = new Map(profs.map((p) => [p.id, p.full_name || p.email]));
  return { total: res.count ?? 0, rows: rows.map((r) => ({ ...r, actor: r.actor_id ? byId.get(r.actor_id) ?? "Unknown" : "System" })) };
}
