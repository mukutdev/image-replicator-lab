import { queryOptions } from "@tanstack/react-query";
import { getPublicJobBySlug, listPublicJobs, type PublicJobFilters } from "@/lib/db/jobs";

export const publicJobQuery = (slug: string) => queryOptions({
  queryKey: ["public-job", slug], queryFn: () => getPublicJobBySlug(slug),
});
export const publicJobsQuery = (filters: PublicJobFilters = {}) => queryOptions({
  queryKey: ["public-jobs", filters], queryFn: () => listPublicJobs(filters),
});