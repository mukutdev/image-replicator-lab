import { getJobBySlug } from "@/lib/db/jobs";
import { hasApplied } from "@/lib/db/applications";
/** Browser session and RLS scope this read; never use the public persisted cache. */
export async function getAppliedJob(slug: string) {
  const job = await getJobBySlug(slug);
  if (!job || job.is_demo || !await hasApplied(job.id)) return null;
  return job;
}
