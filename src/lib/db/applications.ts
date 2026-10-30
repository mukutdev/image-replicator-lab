import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { DbFriendlyError, SAMPLE_JOB_NO_APPLY, unwrap } from "./errors";
import { pageRange, type ApplicationStatus } from "./types";

export async function applyToJob(jobId: string, note?: string) {
  const id = z.string().uuid().parse(jobId);
  const cleanNote = z.string().trim().max(1000).optional().parse(note) || null;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new DbFriendlyError("Please sign in to continue.");
  const job = unwrap(await supabase.from("jobs").select("is_demo").eq("id", id).maybeSingle());
  if (job?.is_demo) throw new DbFriendlyError(SAMPLE_JOB_NO_APPLY);
  return unwrap(
    await supabase
      .from("applications")
      .insert({ job_id: id, candidate_id: u.user.id, status: "applied", note: cleanNote })
      .select("id, status, created_at")
      .single(),
  );
}

export async function listMyApplications(page = 1) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { rows: [], total: 0 };
  const { from, to } = pageRange(page);
  const res = await supabase
    .from("applications")
    .select("id, status, note, created_at, job:jobs(id, slug, title, city, state, status, company:companies(name, slug, logo_url))", { count: "exact" })
    .eq("candidate_id", u.user.id)
    .order("created_at", { ascending: false })
    .range(from, to);
  return { rows: unwrap(res) ?? [], total: res.count ?? 0 };
}

export async function hasApplied(jobId: string) {
  const { data: u } = await supabase.auth.getUser();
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
  z.enum(["applied", "reviewed", "interview", "hired", "not_a_fit"]).parse(status);
  return unwrap(await supabase.from("applications").update({ status }).eq("id", id).select("id, status").single());
}

export async function withdrawApplication(id: string) {
  unwrap(await supabase.from("applications").delete().eq("id", id));
}
