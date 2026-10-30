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
