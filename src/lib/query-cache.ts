import { dehydrate, hydrate, type QueryClient, type QueryKey } from "@tanstack/react-query";

export const QUERY_STALE_MS = 60_000;
export const QUERY_GC_MS = 10 * 60_000;
export const PUBLIC_CACHE_MAX_AGE = 30 * 60_000;
export const PUBLIC_CACHE_KEY = "ja:public-query-cache:v7";
const publicKeys = new Set(["public-jobs", "public-job", "public-facets", "home-jobs"]);
export function isPersistableQuery(key: QueryKey) { return publicKeys.has(String(key[0])); }
export function isPublicQuery(key: QueryKey) { return isPersistableQuery(key) || key[0] === "public-company" || (key[0] === "public" && ["category-tree", "prices", "referral-settings"].includes(String(key[1]))); }
export const queryDefaults = { staleTime: QUERY_STALE_MS, gcTime: QUERY_GC_MS, refetchOnWindowFocus: false };

/** List placeholders only; a detail must never show the previous record. */
export function configureListCaches(client: QueryClient) {
  // No family-wide placeholders: unrelated routes must never inherit old rows.
  client.setQueryDefaults(["session-info"], { staleTime: Infinity });
  client.setQueryDefaults(["public-facets"], { staleTime: 5 * 60_000 });
}
export function sameListPlaceholder<T>(scope: readonly unknown[]) {
  return (previous: T | undefined, query: { queryKey: QueryKey } | undefined): T | undefined =>
    query && scope.every((part, index) => query.queryKey[index] === part) ? previous : undefined;
}
export function currentQueryData<T>(query: { data: T | undefined; isPlaceholderData: boolean }): T | undefined {
  return query.isPlaceholderData ? undefined : query.data;
}

/** Called after hydration only. Explicit allow-list prevents private cache persistence. */
export function startPublicPersistence(client: QueryClient) {
  try {
    // Older card projections (v5 had no employer label; v6 had no market_slug).
    for (const old of ["v4", "v5", "v6"]) localStorage.removeItem(`ja:public-query-cache:${old}`);
    const raw = localStorage.getItem(PUBLIC_CACHE_KEY);
    if (raw) {
      const stored = JSON.parse(raw);
      if (typeof stored.savedAt === "number" && Date.now() - stored.savedAt < PUBLIC_CACHE_MAX_AGE && Array.isArray(stored.state?.queries)) {
        hydrate(client, { mutations: [], queries: stored.state.queries.filter((q: { queryKey: QueryKey; state: { dataUpdatedAt: number } }) => isPersistableQuery(q.queryKey) && Date.now() - q.state.dataUpdatedAt < PUBLIC_CACHE_MAX_AGE) });
      } else localStorage.removeItem(PUBLIC_CACHE_KEY);
    }
  } catch { /* Storage denied or obsolete cache: normal network loading still works. */ }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const unsubscribe = client.getQueryCache().subscribe(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        const state = dehydrate(client, { shouldDehydrateMutation: () => false, shouldDehydrateQuery: (q) => isPersistableQuery(q.queryKey) && q.state.status === "success" && !q.state.isInvalidated });
        localStorage.setItem(PUBLIC_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), state }));
      } catch { /* Full/unavailable localStorage is not a page error. */ }
    }, 250);
  });
  return () => { unsubscribe(); if (timer) clearTimeout(timer); };
}

/** Existing UI mutations invalidate their own family; refresh dependent public/count lists too. */
export function connectRelatedInvalidation(client: QueryClient) {
  let expanding = false;
  return client.getQueryCache().subscribe((event) => {
    if (expanding || event.type !== "updated" || event.action.type !== "invalidate") return;
    const family = event.query.queryKey[0];
    if (!["employer", "candidate", "admin"].includes(String(family))) return;
    expanding = true;
    void client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== family && (isPublicQuery(q.queryKey) || ["employer", "candidate", "admin"].includes(String(q.queryKey[0]))) });
    expanding = false;
  });
}