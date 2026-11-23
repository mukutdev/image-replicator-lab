import type { PublicJob } from "@/lib/db/jobs";
import { jobEmployer } from "@/lib/job-employer";

/** True only for a full job card row (cached ID-only lists are skipped). */
export function isJobRow(v: unknown): v is PublicJob {
  const r = v as Record<string, unknown> | null;
  return !!r && typeof r === "object" && typeof r["id"] === "string" && typeof r["title"] === "string" && !!(r["title"] as string).trim() && typeof r["slug"] === "string";
}
/** Job rows from cached list query data ({ rows } or arrays); anything else is ignored. */
export function jobRowsFromCache(data: unknown): PublicJob[] {
  const list = Array.isArray(data) ? data : (data as { rows?: unknown } | null)?.rows;
  return Array.isArray(list) ? list.filter(isJobRow) : [];
}
export function cachedRelatedJobs(lists: readonly PublicJob[][], categoryIds: ReadonlySet<string>, currentId: string, limit = 3) {
  const seen = new Set<string>();
  return lists.flat().filter(isJobRow).filter(job => {
    if (job.id === currentId || job.is_demo || !categoryIds.has(job.id) || seen.has(job.id)) return false;
    // A card needs a link and an employer to show; never render an empty "?" card.
    if (!job.slug.trim() || !jobEmployer(job).name?.trim()) return false;
    seen.add(job.id);
    return true;
  }).slice(0, limit);
}