import { queryOptions } from "@tanstack/react-query";
import { getPublicJobBySlug, listPublicJobs, listLiveFacets, type PublicJobFilters } from "@/lib/db/jobs";
import { readPublicJob, readPublicJobs } from "./public-data.functions";

export const publicCountsQuery = () => queryOptions({
  queryKey: ["public-facets"], queryFn: listLiveFacets, staleTime: 5 * 60_000,
});

export const publicJobQuery = (slug: string) => queryOptions({
  queryKey: ["public-job", slug], queryFn: () => readPublicJob({ data: slug }), staleTime: 60_000,
});
export const publicJobsQuery = (filters: PublicJobFilters = {}) => queryOptions({
  queryKey: ["public-jobs", "search", filters], queryFn: () => readPublicJobs({ data: filters }), staleTime: 60_000,
});