import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { track } from "@/lib/site-analytics";
import { BrowseAlertBar } from "@/components/jobsanytime/BrowseAlertBar";
import { useRoleShown } from "@/components/home/useWhoChoice";
import { milesBetween } from "@/lib/area";
import { categoryName, subBySlug } from "@/config/categories";
import { markets } from "@/mocks/markets";
import { AREA_GROUPS, groupForLocations } from "@/lib/area-groups";
import { ChevronLeft, ChevronRight, Mail, MapPin, Pencil, Search, SearchX, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useArea } from "@/lib/area";
import {
  EmptyState,
  FilterPanel,
  type JobFilters,
} from "@/components/jobsanytime";
import { cleanSearch, filtersFromSearch, hasActiveSearch, mergeFilters, type JobsSearch } from "@/lib/jobs-url";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listPublicJobs, type PublicJob } from "@/lib/db/jobs";
import { publicCountsQuery } from "@/lib/public-queries";
import { homeBrowseSeed } from "@/lib/home-list-cache";
import { friendlyError } from "@/lib/db/errors";
import { toDbArrangement, type PublicSort } from "@/lib/public-jobs";
import { PublicJobCard } from "@/components/jobsanytime/PublicJobCard";
import { JobAlertBox } from "@/components/jobsanytime/JobAlertBox";
import { currentQueryData, sameListPlaceholder } from "@/lib/query-cache";
import { Skeleton } from "@/components/ui/skeleton";
import { JobCardSkeleton } from "@/components/motion/Skeletons";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { seoPageQuery, seoPageHead, SEO_DEFAULTS } from "@/lib/seo-pages";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";
import { JobSearchSuggest } from "@/components/jobsanytime/JobSearchSuggest";
import { suggestionSearch } from "@/lib/job-search-suggest";

export const Route = createFileRoute("/jobs/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(seoPageQuery("jobs")),
  head: ({ loaderData }) => seoPageHead(loaderData, SEO_DEFAULTS["jobs"] ?? { title: "Browse jobs", description: "Search open jobs." }, "/jobs"),
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  validateSearch: (s: Record<string, unknown>): JobsSearch => cleanSearch({
    q: typeof s["q"] === "string" ? s["q"] : undefined,
    alert: s["alert"] === true || s["alert"] === "true" ? true : undefined,
    category: typeof s["category"] === "string" ? s["category"] : undefined,
    sub: typeof s["sub"] === "string" ? s["sub"] : undefined,
    type: typeof s["type"] === "string" ? s["type"] : undefined,
    mode: typeof s["mode"] === "string" ? s["mode"] : undefined,
    loc: typeof s["loc"] === "string" ? s["loc"] : undefined,
    market: typeof s["market"] === "string" ? s["market"] : undefined,
    miles: typeof s["miles"] === "number" ? s["miles"] : undefined,
    exp: typeof s["exp"] === "string" ? s["exp"] : undefined,
    posted: typeof s["posted"] === "string" ? s["posted"] : undefined,
    page: Number.isInteger(Number(s["page"])) && Number(s["page"]) > 1 ? Number(s["page"]) : undefined,
    sort: s["sort"] === "newest" || s["sort"] === "pay" ? s["sort"] : undefined,
  }),
  component: JobsPage,
});

const DB_PAGE = 20;

/** Selected markets, widened to nearby ones when a distance is chosen. */
function marketSlugs(f: JobFilters) {
  if (!f.locations.length) return undefined;
  const picked = markets.filter((m) => f.locations.includes(m.slug));
  if (!f.distance) return picked.map((m) => m.slug);
  return markets.filter((m) => picked.some((p) => p.slug === m.slug || milesBetween(p, m) <= f.distance)).map((m) => m.slug);
}

function JobsPage() {
  useRoleShown();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/jobs/" });
  // The URL is the only source of truth: every change merges into it, never rebuilds it.
  const filters = useMemo(() => filtersFromSearch(search), [search]);
  const query = { q: search.q ?? "" };
  const page = search.page ?? 1;
  const [q, setQ] = useState(query.q);
  useEffect(() => { setQ(search.q ?? ""); }, [search.q]);
  const [searchOpen, setSearchOpen] = useState(false);
  // Aron #37: filters, sort and pages each add a history step, so Back returns to the previous filtered page.
  const setPage = (n: number) => void navigate({ search: (prev: JobsSearch) => cleanSearch({ ...prev, page: n > 1 ? n : undefined }) });
  const [alertOpen, setAlertOpen] = useState(false);
  const sort: PublicSort = search.sort ?? "featured";
  const setSort = (v: PublicSort) => void navigate({ search: (prev: JobsSearch) => cleanSearch({ ...prev, sort: v === "newest" || v === "pay" ? v : undefined, page: undefined }) });
  useEffect(() => { if (search.alert) setAlertOpen(true); }, [search.alert]);
  const [area] = useArea();
  // Start with the visitor's remembered area from the home page.
  useEffect(() => {
    if (area?.slug && !filters.locations.length) void navigate({ search: (prev: JobsSearch) => mergeFilters(prev, { ...filtersFromSearch(prev), locations: [area.slug] }), replace: true });
  }, [area?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const dbFilters = {
    q: query.q || undefined, category: filters.category || undefined, subcategories: filters.subs,
    markets: marketSlugs(filters), employmentTypes: filters.jobTypes, workArrangements: filters.workModes.map(toDbArrangement),
    sort: query.q && sort === "featured" ? "relevance" as const : sort, postedWithinDays: filters.posted !== "any" ? Number(filters.posted) : undefined,
    experience: filters.experience !== "any" ? filters.experience : undefined, page, pageSize: DB_PAGE,
  };
  const client = useQueryClient();
  const unfiltered = !dbFilters.q && !dbFilters.category && !dbFilters.subcategories.length && !dbFilters.markets?.length && !dbFilters.employmentTypes.length && !dbFilters.workArrangements.length && !dbFilters.postedWithinDays && !dbFilters.experience && sort === "featured" && page === 1;
  const homeState = client.getQueryState<PublicJob[]>(["home-jobs"]);
  const countState = client.getQueryState<{ total: number }>(["public-facets"]);
  const results = useQuery({ queryKey: ["public-jobs", "search", dbFilters], queryFn: () => listPublicJobs(dbFilters), placeholderData: sameListPlaceholder(["public-jobs", "search"]),
    ...homeBrowseSeed(unfiltered, homeState, countState, DB_PAGE),
  });
  const facets = useQuery(publicCountsQuery());
  const activeData = currentQueryData(results);
  // Aron #32: the header count (facets) and "N jobs found" must agree. When a fresh unfiltered list disagrees with
  // cached counts, refresh the counts.
  const listTotal = unfiltered && results.isFetchedAfterMount && !results.isPlaceholderData ? results.data?.total : undefined;
  useEffect(() => {
    if (listTotal != null && facets.data && facets.data.total !== listTotal && !facets.isFetching) void facets.refetch();
  }, [listTotal, facets.data?.total]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = activeData?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / DB_PAGE));
  // Aron #38: a link to a page past the end (or one left from a bigger result) jumps to the last real page instead of
  // "N jobs found" over an empty list.
  const pastEnd = !!activeData && total > 0 && page > pages;
  useEffect(() => { if (pastEnd) void navigate({ search: (prev: JobsSearch) => cleanSearch({ ...prev, page: pages > 1 ? pages : undefined }), replace: true }); }, [pastEnd, pages]); // eslint-disable-line react-hooks/exhaustive-deps
  // Analytics: one job_search per distinct search (keyword, place, category) once results are in.
  const searchKey = JSON.stringify([search.q ?? "", (search as Record<string, unknown>)["loc"] ?? "", (search as Record<string, unknown>)["category"] ?? "", (search as Record<string, unknown>)["sub"] ?? ""]);
  useEffect(() => {
    if (!activeData) return;
    const [q, loc, category, sub] = JSON.parse(searchKey) as string[];
    track("job_search", { q, loc, category, sub, results: activeData.total });
  }, [searchKey, !!activeData]); // eslint-disable-line react-hooks/exhaustive-deps
  const current = Math.min(page, pages);
  const visible = results.data?.rows ?? [];
  const marketOptions = markets.map((m) => ({ m, count: facets.data?.markets[m.slug] ?? 0 })).filter((x) => x.count > 0).sort((x, y) => y.count - x.count);

  const updateFilters = (next: JobFilters) => void navigate({ search: (prev: JobsSearch) => mergeFilters(prev, next) });
  const submitSearch = (keyword: string) => {
    setSearchOpen(false);
    void navigate({ search: (prev: JobsSearch) => cleanSearch({ ...prev, q: keyword.trim().slice(0, 200) || undefined, page: undefined }) });
  };
  const resetAll = () => {
    setQ("");
    void navigate({ search: (prev: JobsSearch) => cleanSearch({ alert: prev.alert }) });
  };
  // Database facet counts cover all live jobs; hide them once a keyword or filter narrows the list.
  const narrowed = hasActiveSearch(query.q, filters);
  // A link like /jobs?loc=<all Brooklyn markets> is shown as the group ("Brooklyn"), not six towns.
  const group = groupForLocations(filters.locations);
  const locationName = group ? group.label : filters.locations.length ? filters.locations.map((slug) => markets.find((m) => m.slug === slug)?.name ?? slug).join(", ") : "";
  const groupOptions = AREA_GROUPS.map((g) => ({ g, count: g.markets.reduce((n, m) => n + (facets.data?.markets[m] ?? 0), 0) })).filter((x) => x.count > 0 || x.g.id === group?.id);

  type Chip = { key: "subs" | "locations"; v: string; label: string; remove: string[] };
  const activeChips: Chip[] = [
    ...filters.subs.map((v) => ({ key: "subs" as const, v, label: subBySlug(filters.category, v)?.name ?? v, remove: [v] })),
    ...(group
      ? [{ key: "locations" as const, v: group.id, label: group.label, remove: [...group.markets] }]
      : filters.locations.map((v) => ({ key: "locations" as const, v, label: markets.find((m) => m.slug === v)?.name ?? v, remove: [v] }))),
  ].filter((c) => c.v && c.label.trim());

  const summary = [query.q || "All jobs", locationName || "All locations"].join(" · ");
  return (
    <div>
      <section className="border-b border-border bg-hero px-4 py-4 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-xl font-bold leading-tight text-ink sm:text-[2.5rem]">{group ? `Jobs in ${group.label}` : "Find your next job"}</h1>
          <p className="mt-2 hidden text-muted-foreground sm:block">Open roles across Jewish communities nationwide, updated daily.</p>
          {/* Phones: one tappable line that opens the full search. */}
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-expanded={searchOpen}
            aria-controls="jobs-search-form"
            className={cn("mt-3 flex min-h-12 w-full items-center gap-2 rounded-xl border border-border bg-surface px-3 text-left text-sm shadow-card sm:hidden", searchOpen && "sr-only")}
          >
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1 truncate font-medium text-ink">{summary}</span>
            <Pencil className="size-4 shrink-0 text-primary" aria-hidden />
            <span className="sr-only">Edit search</span>
          </button>
          <form data-wa-avoid
            id="jobs-search-form"
            data-tour="jobs-search"
            onSubmit={(e) => { e.preventDefault(); submitSearch(q); }}
            className={cn("mt-3 max-w-3xl flex-col gap-2 rounded-xl border border-border bg-surface p-2 shadow-card-hover sm:mt-6 sm:flex sm:flex-row sm:items-center", searchOpen ? "flex" : "hidden")}
          >
            <JobSearchSuggest value={q} onChange={setQ} placeholder="Job title, keyword or company" className="flex-1 px-3 py-2.5"
              onChoose={(choice) => {
                if (choice.kind !== "category") { submitSearch(choice.text); return; }
                setQ(""); setSearchOpen(false);
                void navigate({ search: (prev: JobsSearch) => suggestionSearch(prev, choice) });
              }} />
            <div className="hidden h-8 w-px bg-border sm:block" />
            <div data-tour="jobs-location" className="flex flex-1 items-center gap-2 border-t border-border px-3 py-1 sm:border-t-0">
              <MapPin className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              <Select
                value={group ? `group:${group.id}` : filters.locations[0] ?? "all"}
                onValueChange={(v) => {
                  const g = v.startsWith("group:") ? AREA_GROUPS.find((x) => `group:${x.id}` === v) : undefined;
                  updateFilters({ ...filters, locations: g ? [...g.markets] : v === "all" ? [] : [v] });
                }}
              >
                <SelectTrigger
                  aria-label="Location"
                  className="h-9 w-full border-0 bg-transparent px-1 text-base shadow-none md:text-sm"
                >
                  <SelectValue placeholder="All locations" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All locations</SelectItem>
                  {groupOptions.map(({ g, count }) => <SelectItem key={g.id} value={`group:${g.id}`}>{narrowed ? `${g.label} – all areas` : `${g.label} – all areas (${count})`}</SelectItem>)}
                  {marketOptions.map(({ m, count }) => <SelectItem key={m.slug} value={m.slug}>{narrowed ? m.name : `${m.name} (${count})`}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" size="lg" className="h-11 bg-primary px-8 text-primary-foreground hover:bg-primary-hover">
              Search
            </Button>
          </form>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-3 px-4 py-4 sm:px-6 sm:py-8 lg:grid-cols-[280px_1fr] lg:gap-8">
        <div data-tour="jobs-filters" className="hidden lg:block">
          <FilterPanel
            part="aside"
            className="h-fit lg:sticky lg:top-24"
            value={filters}
            onChange={updateFilters}
            onClear={resetAll}
            showCounts={!narrowed}
            {...(activeData ? { resultCount: activeData.total } : {})}
            facets={facets.data ?? { categories: {}, subs: {}, markets: {} }}
          />
        </div>

        <div className="min-w-0">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-h-5 text-sm text-muted-foreground" aria-live="polite">
            {activeData ? <p><span className="nums font-semibold text-ink">{total}</span> {total === 1 ? "job" : "jobs"} found</p> : <Skeleton className="h-4 w-28" aria-label="Loading jobs" />}
          </div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:flex-wrap sm:justify-end">
            <div data-tour="jobs-filters" className="lg:hidden">
              <FilterPanel
                part="drawer"
                value={filters}
                onChange={updateFilters}
                onClear={resetAll}
                showCounts={!narrowed}
                {...(activeData ? { resultCount: activeData.total } : {})}
                facets={facets.data ?? { categories: {}, subs: {}, markets: {} }}
              />
            </div>
            <Select value={sort} onValueChange={(v) => setSort(v as PublicSort)}>
              <SelectTrigger className="h-11 w-full sm:w-44" aria-label="Sort jobs"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="featured">{query.q ? "Best match" : "Featured first"}</SelectItem><SelectItem value="newest">Newest</SelectItem><SelectItem value="pay">Highest pay</SelectItem></SelectContent>
            </Select>
            <Button type="button" variant="outline" size="sm" className="h-11" data-tour="jobs-alert" onClick={() => setAlertOpen(true)} aria-label="Get these jobs by email">
              <Mail className="size-4" aria-hidden /><span className="hidden sm:inline">Get these jobs by email</span><span className="sm:hidden">Alerts</span>
            </Button>
          </div>
          </div>

          <Dialog open={alertOpen} onOpenChange={(open) => { setAlertOpen(open); if (!open && search.alert) void navigate({ search: (prev: JobsSearch) => cleanSearch({ ...prev, alert: undefined }), replace: true }); }}>
            <DialogContent className="max-w-md p-4 sm:p-6">
              <DialogHeader>
                <DialogTitle>Get these jobs by email</DialogTitle>
              </DialogHeader>
              <JobAlertBox
                target={{
                  categorySlug: filters.category || undefined,
                  subcategorySlug: filters.subs[0],
                  marketSlug: filters.locations[0],
                }}
                chooseTarget
                heading="New matches, straight to your inbox"
                subtext="Pick a category and location, or keep the ones you're browsing."
              />
            </DialogContent>
          </Dialog>

          {filters.category || activeChips.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {filters.category ? (
                <button type="button" onClick={() => updateFilters({ ...filters, category: "", subs: [] })} className="inline-flex min-h-8 items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-3 py-1 text-xs font-medium text-ink hover:border-primary">
                  {categoryName(filters.category)}<X className="size-3" aria-hidden /><span className="sr-only">Remove filter</span>
                </button>
              ) : null}
              {activeChips.map((c) => (
                <button
                  key={c.key + c.v}
                  type="button"
                  onClick={() => updateFilters({ ...filters, [c.key]: filters[c.key].filter((x) => !c.remove.includes(x)) })}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink hover:border-primary"
                >
                  {c.label}
                  <X className="size-3" aria-hidden /><span className="sr-only">Remove filter</span>
                </button>
              ))}
            </div>
          ) : null}

          {results.isLoading ? (
            // Taller than one screen so the footer never shows (and then jumps down) while jobs load.
            <div className="mt-4 grid min-h-[100svh] content-start gap-3 xl:grid-cols-2">{[0, 1, 2, 3, 4, 5].map((i) => <JobCardSkeleton key={i} />)}</div>
          ) : results.isError ? (
            <p role="alert" className="mt-5 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{friendlyError(results.error)}</p>
          ) : visible.length ? (
            <div data-tour="jobs-results" className={cn("mt-4 grid gap-3 xl:grid-cols-2", results.isFetching && "opacity-70")}>
              {visible.map((job, i) => (
                <PublicJobCard key={job.id} job={job} index={i} />
              ))}
            </div>
          ) : activeData && total > 0 && page > pages ? (
            <EmptyState
              className="mt-5"
              icon={SearchX}
              title="This page is empty"
              description={`There are only ${pages} ${pages === 1 ? "page" : "pages"} of jobs.`}
              action={<Button variant="outline" onClick={() => setPage(1)}>Go to page 1</Button>}
            />
          ) : (
            <EmptyState
              className="mt-5"
              icon={SearchX}
              title="No jobs match your search"
              description="Try fewer filters, a different keyword, or a nearby location."
              action={
                <Button variant="outline" onClick={resetAll}>
                  Clear search and filters
                </Button>
              }
            />
          )}

          {activeData && pages > 1 ? (
            <nav className="mt-8 flex items-center justify-center gap-1" aria-label="Pagination">
              <button
                type="button"
                disabled={current === 1}
                onClick={() => setPage(current - 1)}
                className="flex size-11 items-center justify-center rounded-lg border border-border bg-surface text-ink disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft className="size-4" />
              </button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPage(n)}
                  aria-current={n === current ? "page" : undefined}
                  className={cn(
                    "nums size-11 rounded-lg text-sm font-semibold",
                    n === current ? "bg-ink text-ink-foreground" : "text-ink hover:bg-surface",
                  )}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                disabled={current === pages}
                onClick={() => setPage(current + 1)}
                className="flex size-11 items-center justify-center rounded-lg border border-border bg-surface text-ink disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight className="size-4" />
              </button>
            </nav>
          ) : null}
        </div>
      </div>
      <BrowseAlertBar current={filters.category || filters.locations[0] ? { categorySlug: filters.category || undefined, subcategorySlug: filters.subs[0], marketSlug: filters.locations[0] } : null} />
      {/* The alerts bar sits over the bottom of the page; leave room so the last cards stay reachable. */}
      <div className="h-24 sm:h-16" aria-hidden />
    </div>
  );
}
