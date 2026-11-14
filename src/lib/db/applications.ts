import { sessionUser } from "@/lib/auth-session";
import { readReferral, removeReferral } from "@/lib/referral-storage";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { DbFriendlyError, SAMPLE_JOB_NO_APPLY, unwrap } from "./errors";
import { pageRange, type ApplicationStatus, type JobStatus } from "./types";

const appStatus = z.enum(["applied", "reviewed", "interview", "hired", "not_a_fit"]);

/** One row of the employer_applicants RPC (candidate contact is null unless shared). */
export interface EmployerApplicant {
  application_id: string;
  job_id: string;
  job_title: string;
  job_slug: string;
  job_status: JobStatus;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string | null;
  candidate_phone: string | null;
  headline: string | null;
  city: string | null;
  state: string | null;
  resume_path: string | null;
  note: string | null;
  status: ApplicationStatus;
  applied_at: string;
  updated_at: string;
  referred_by_name?: string | null;
  referral_bonus?: number | null;
  referral_state?: string | null;
  referral_flagged?: boolean;
}

/** Every applicant across the employer's jobs (or one job / one status), newest first. */
export async function listEmployerApplicants(jobId?: string, status?: ApplicationStatus): Promise<EmployerApplicant[]> {
  const args: { _job_id?: string; _status?: ApplicationStatus } = {};
  if (jobId) args._job_id = z.string().uuid().parse(jobId);
  if (status) args._status = appStatus.parse(status);
  const rows = z.array(z.object({ referred_by_name: z.string().nullable().optional(), referral_bonus: z.number().nullable().optional(), referral_state: z.string().nullable().optional(), referral_flagged: z.boolean().optional() }).passthrough()).parse(unwrap(await supabase.rpc("employer_applicants", args)) ?? []) as unknown as EmployerApplicant[];
  return rows;
}

export async function applyToJob(jobId: string, note?: string) {
  const id = z.string().uuid().parse(jobId);
  const cleanNote = z.string().trim().max(1000).optional().parse(note) || null;
  const u = { user: await sessionUser() };
  if (!u.user) throw new DbFriendlyError("Please sign in to continue.");
  const job = unwrap(await supabase.from("jobs").select("is_demo").eq("id", id).maybeSingle());
  if (job?.is_demo) throw new DbFriendlyError(SAMPLE_JOB_NO_APPLY);
  const referral = readReferral(id);
  const result = unwrap(
    await supabase
      .from("applications")
      .insert({ job_id: id, candidate_id: u.user.id, status: "applied", note: cleanNote, ...(referral ? { referral_code: referral } : {}) })
      .select("id, status, created_at")
      .single(),
  );
  removeReferral(id);
  return result;
}

export async function listMyApplications(page = 1, filter: "all" | "active" | "closed" = "all") {
  const u = { user: await sessionUser() };
  if (!u.user) return { rows: [], total: 0 };
  const { from, to } = pageRange(page);
  let query = supabase
    .from("applications")
    .select("id, status, note, created_at, job:jobs!inner(id, slug, title, city, state, status, company:companies(name, slug, logo_url))", { count: "exact" })
    .eq("candidate_id", u.user.id).eq("job.is_demo", false);
  if (filter === "active") query = query.eq("job.status", "active");
  if (filter === "closed") query = query.neq("job.status", "active");
  const res = await query
    .order("created_at", { ascending: false })
    .range(from, to);
  return { rows: unwrap(res) ?? [], total: res.count ?? 0 };
}

/** Batch membership is private, session scoped and shared by candidate cards/invites. */
export async function listMyAppliedJobs() {
  const user = await sessionUser();
  if (!user) return [];
  const rows: { id: string; job_id: string }[] = [];
  for (let start = 0; ; start += 1000) {
    const batch = unwrap(await supabase.from("applications").select("id, job_id").eq("candidate_id", user.id).order("id").range(start, start + 999)) ?? [];
    rows.push(...batch);
    if (batch.length < 1000) return rows;
  }
}
export const appliedJobsQuery = (userId: string) => ({ queryKey: ["candidate", "applied-jobs", userId], queryFn: listMyAppliedJobs });

export async function hasApplied(jobId: string) {
  const u = { user: await sessionUser() };
  if (!u.user) return false;
  const row = unwrap(
    await supabase.from("applications").select("id").eq("job_id", jobId).eq("candidate_id", u.user.id).maybeSingle(),
  );
  return !!row;
}

export async function listJobApplicants(jobId: string, page = 1) {
  const { from, to } = pageRange(page);
  const res = await supabase
    .from("applications")
    .select("id, status, note, created_at, candidate_id", { count: "exact" })
    .eq("job_id", jobId)
    .order("created_at", { ascending: false })
    .range(from, to);
  return { rows: unwrap(res) ?? [], total: res.count ?? 0 };
}

export async function setApplicationStatus(id: string, status: ApplicationStatus) {
  // "Not a fit" only goes through employer_mark_not_fit (NotFitDialog), never a direct update.
  z.enum(["applied", "reviewed", "interview", "hired"]).parse(status);
  return unwrap(await supabase.from("applications").update({ status }).eq("id", id).select("id, status").single());
}

export async function withdrawApplication(id: string) {
  const { error } = await supabase.from("applications").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/** Applicants for one job, newest first, with the candidate details employers may see. */
export async function listJobApplicantsDetailed(jobId: string, page = 1) {
  const { rows, total } = await listJobApplicants(jobId, page);
  const ids = rows.map((r) => r.candidate_id);
  if (!ids.length) return { rows: [], total };
  const [profiles, cps] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, phone").in("id", ids),
    supabase.from("candidate_profiles").select("user_id, headline, city, state, resume_path, share_contact").in("user_id", ids),
  ]);
  const p = new Map((unwrap(profiles) ?? []).map((x) => [x.id, x]));
  const c = new Map((unwrap(cps) ?? []).map((x) => [x.user_id, x]));
  return {
    total,
    rows: rows.map((r) => {
      const pr = p.get(r.candidate_id);
      const cp = c.get(r.candidate_id);
      const share = !!cp?.share_contact;
      return {
        ...r,
        name: pr?.full_name?.trim() || "Candidate",
        headline: cp?.headline ?? null,
        location: [cp?.city, cp?.state].filter(Boolean).join(", ") || null,
        resume_path: cp?.resume_path ?? null,
        email: share ? pr?.email ?? null : null,
        phone: share ? pr?.phone ?? null : null,
      };
    }),
  };
}
export type JobApplicant = Awaited<ReturnType<typeof listJobApplicantsDetailed>>["rows"][number];

/** Application totals and the newest few across a company's jobs. */
export async function companyApplicationsOverview(companyId: string, recent = 5) {
  const base = () => supabase.from("applications").select("id, jobs!inner(company_id)", { count: "exact", head: true }).eq("jobs.company_id", companyId);
  const [all, fresh, latest] = await Promise.all([
    base(),
    base().eq("status", "applied"),
    supabase.from("applications")
      .select("id, status, created_at, candidate_id, job:jobs!inner(id, title, company_id)")
      .eq("job.company_id", companyId)
      .order("created_at", { ascending: false })
      .limit(recent),
  ]);
  unwrap(all); unwrap(fresh);
  const rows = unwrap(latest) ?? [];
  const ids = rows.map((r) => r.candidate_id);
  const names = ids.length ? new Map((unwrap(await supabase.from("profiles").select("id, full_name").in("id", ids)) ?? []).map((x) => [x.id, x.full_name])) : new Map();
  return {
    total: all.count ?? 0,
    newCount: fresh.count ?? 0,
    recent: rows.map((r) => ({ id: r.id, status: r.status, created_at: r.created_at, job: r.job?.title ?? "", name: names.get(r.candidate_id)?.trim() || "Candidate" })),
  };
}
