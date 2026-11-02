import type { PublicJob } from "@/lib/db/jobs";

export function cachedRelatedJobs(lists: readonly PublicJob[][], categoryIds: ReadonlySet<string>, currentId: string, limit = 3) {
  const seen = new Set<string>();
  return lists.flat().filter(job => {
    if (job.id === currentId || job.is_demo || !categoryIds.has(job.id) || seen.has(job.id)) return false;
    seen.add(job.id);
    return true;
  }).slice(0, limit);
}