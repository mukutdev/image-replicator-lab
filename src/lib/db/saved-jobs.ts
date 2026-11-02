import { sessionUser } from "@/lib/auth-session";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { DbFriendlyError, unwrap } from "./errors";
import { PUBLIC_COMPANY_COLS, PUBLIC_JOB_COLS } from "./jobs";
import { pageRange } from "./types";

async function currentUserId() {
  const user = await sessionUser();
  if (!user) throw new DbFriendlyError("Please sign in to save jobs.");
  return user.id;
}
export async function listSavedJobIds() {
  const userId = await currentUserId();
  const ids: string[] = [];
  for (let start = 0; ; start += 1000) {
    const rows = unwrap(await supabase.from("saved_jobs").select("job_id").eq("user_id", userId).order("job_id").range(start, start + 999)) ?? [];
    ids.push(...rows.map((r) => r.job_id));
    if (rows.length < 1000) break;
  }
  return ids;
}
export async function listMySavedJobs(page = 1) {
  const userId = await currentUserId();
  const { from, to } = pageRange(page);
  const response = await supabase.from("saved_jobs")
    .select(`job_id, created_at, job:jobs!inner(${PUBLIC_JOB_COLS}, company:companies(${PUBLIC_COMPANY_COLS}))`, { count: "exact" })
    .eq("user_id", userId).eq("job.is_demo", false).order("created_at", { ascending: false }).range(from, to);
  return { rows: unwrap(response) ?? [], total: response.count ?? 0 };
}
export async function setJobSaved(jobId: string, saved: boolean) {
  const id = z.string().uuid().parse(jobId);
  const userId = await currentUserId();
  if (saved) unwrap(await supabase.from("saved_jobs").insert({ user_id: userId, job_id: id }));
  else unwrap(await supabase.from("saved_jobs").delete().eq("user_id", userId).eq("job_id", id));
}