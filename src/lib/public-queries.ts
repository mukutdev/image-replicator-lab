import { queryOptions } from "@tanstack/react-query";
import { getPublicJobBySlug, listPublicJobs, listLiveFacets, type PublicJobFilters } from "@/lib/db/jobs";

export const publicCountsQuery = () => queryOptions({
  queryKey: ["public-facets"], queryFn: listLiveFacets, staleTime: 5 * 60_000,
});

export const publicJobQuery = (slug: string) => queryOptions({
  queryKey: ["public-job", slug], queryFn: () => getPublicJobBySlug(slug), staleTime: 60_000,
});
export const publicJobsQuery = (filters: PublicJobFilters = {}) => queryOptions({
  queryKey: ["public-jobs", "search", filters], queryFn: () => listPublicJobs(filters), staleTime: 60_000,
});