import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { milesBetween } from "@/lib/area";
import { categoryName, subBySlug } from "@/config/categories";
import { jobMarket, markets, marketsWithJobs } from "@/mocks/markets";
import { ChevronLeft, ChevronRight, MapPin, Search, SearchX, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useArea } from "@/lib/area";
import {
  EmptyState,
  emptyFilters,
  FilterPanel,
  JobCard,
  type JobFilters,
} from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { companyById, jobs, type Job } from "@/mocks";

export const Route = createFileRoute("/jobs/")({
  head: () => ({
    meta: [
      { title: "Browse jobs in Jewish communities nationwide — JobsAnytime" },
      {
        name: "description",
        content:
          "Search and filter open roles in Brooklyn, Lakewood, Monsey, Monroe, Passaic, Manhattan and Williamsburg.",
      },
      { property: "og:title", content: "Browse jobs in Jewish communities nationwide — JobsAnytime" },
      { property: "og:description", content: "Filter roles nationwide by category, pay, location and job type." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: (s: { category?: unknown; sub?: unknown; type?: unknown; mode?: unknown; loc?: unknown; miles?: unknown }): JobsSearch => ({
    category: typeof s.category === "string" ? s.category : undefined,
    sub: typeof s.sub === "string" ? s.sub : undefined,
    type: typeof s.type === "string" ? s.type : undefined,
    mode: typeof s.mode === "string" ? s.mode : undefined,
    loc: typeof s.loc === "string" ? s.loc : undefined,
    miles: typeof s.miles === "number" ? s.miles : undefined,
  }),
  component: JobsPage,
});

/** Filters live in the URL, e.g. /jobs?category=retail-showroom-sales&sub=showroom-sales */
export interface JobsSearch { category?: string | undefined; sub?: string | undefined; type?: string | undefined; mode?: string | undefined; loc?: string | undefined; miles?: number | undefined }
const list = (v?: string) => (v ? v.split(",").filter(Boolean) : []);
const fromSearch = (s: JobsSearch): JobFilters => ({
  ...emptyFilters, category: s.category ?? "", subs: list(s.sub), jobTypes: list(s.type), workModes: list(s.mode),
  locations: list(s.loc), distance: s.miles ?? 0,
});
const toSearch = (f: JobFilters): JobsSearch => ({
  category: f.category || undefined, sub: f.subs.join(",") || undefined, type: f.jobTypes.join(",") || undefined,
  mode: f.workModes.join(",") || undefined, loc: f.locations.join(",") || undefined, miles: f.distance || undefined,
});

const PAGE_SIZE = 6;
const sortLabels: Record<string, string> = { relevant: "Most relevant", newest: "Newest", salary: "Highest salary" };
const TODAY = new Date("2026-09-26").getTime();

const annual = (j: Job) => (j.salary_period === "hour" ? j.salary_max * 2080 : j.salary_max);
const daysAgo = (j: Job) => (TODAY - new Date(j.posted_at).getTime()) / 86400000;

function applyFilters(list: Job[], q: string, loc: string, f: JobFilters) {
  const kw = q.trim().toLowerCase();
  const where = loc.trim().toLowerCase();
  return list.filter((j) => {
    const company = companyById(j.company_id)?.name ?? "";
    if (kw && !`${j.title} ${categoryName(j.category)} ${company} ${j.description}`.toLowerCase().includes(kw)) return false;
    if (where && !`${j.city} ${j.state}`.toLowerCase().includes(where)) return false;
    if (f.category && j.category !== f.category) return false;
    if (f.subs.length && !f.subs.includes(j.subcategory ?? "")) return false;
    if (f.locations.length) {
      const m = jobMarket(j);
      const ok = m && f.locations.some((slug) => {
        if (slug === m.slug) return true;
        const sel = markets.find((x) => x.slug === slug);
        return !!sel && f.distance > 0 && milesBetween(sel, m) <= f.distance;
      });
      if (!ok) return false;
    }
    if (f.jobTypes.length && !f.jobTypes.includes(j.job_type)) return false;
    if (f.workModes.length && !f.workModes.includes(j.work_mode)) return false;
    if (f.minSalary && annual(j) < f.minSalary) return false;
    if (f.posted !== "any" && daysAgo(j) > Number(f.posted)) return false;
    if (f.experience === "entry" && j.experience_years > 1) return false;
    if (f.experience === "mid" && (j.experience_years < 2 || j.experience_years > 4)) return false;
    if (f.experience === "senior" && j.experience_years < 5) return false;
    return true;
  });
}

function JobsPage() {
  const [q, setQ] = useState("");
  const [loc, setLoc] = useState("");
  const [query, setQuery] = useState({ q: "", loc: "" });
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/jobs/" });
  const [filters, setFiltersState] = useState<JobFilters>(() => fromSearch(search));
  const setFilters = (fn: JobFilters | ((f: JobFilters) => JobFilters)) =>
    setFiltersState((prev) => {
      const next = typeof fn === "function" ? fn(prev) : fn;
      void navigate({ search: toSearch(next), replace: true });
      return next;
    });
  useEffect(() => { setFiltersState(fromSearch(search)); }, [search.category, search.sub]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sort, setSort] = useState("relevant");
  const [page, setPage] = useState(1);
  const [area] = useArea();
  // Start with the visitor's remembered area from the home page.
  useEffect(() => {
    if (area) setFilters((f) => (f.locations.length ? f : { ...f, locations: [area.slug] }));
  }, [area]);

  const results = useMemo(() => {
    const list = applyFilters(jobs, query.q, query.loc, filters);
    if (sort === "newest") return [...list].sort((a, b) => daysAgo(a) - daysAgo(b));
    if (sort === "salary") return [...list].sort((a, b) => annual(b) - annual(a));
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [query, filters, sort]);

  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = results.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const updateFilters = (next: JobFilters) => {
    setFilters(next);
    setPage(1);
  };
  const resetAll = () => {
    setQ("");
    setLoc("");
    setQuery({ q: "", loc: "" });
    updateFilters(emptyFilters);
  };

  const activeChips = [
    ...filters.subs.map((v) => ({ key: "subs" as const, v })),
    ...filters.locations.map((v) => ({ key: "locations" as const, v })),
  ];

  return (
    <div>
      <section className="border-b border-border bg-hero px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-[2rem] font-bold leading-tight text-ink sm:text-[2.5rem]">Find your next job</h1>
          <p className="mt-2 text-muted-foreground">Open roles across Jewish communities nationwide, updated daily.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setQuery({ q, loc });
              setPage(1);
            }}
            className="mt-6 flex max-w-3xl flex-col gap-2 rounded-xl border border-border bg-surface p-2 shadow-card-hover sm:flex-row sm:items-center"
          >
            <label className="flex flex-1 items-center gap-2 px-3 py-2.5">
              <Search className="size-5 text-muted-foreground" aria-hidden />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Job title, keyword or company"
                aria-label="Keyword"
                className="w-full bg-transparent text-base text-ink outline-none placeholder:text-muted-foreground"
              />
            </label>
            <div className="hidden h-8 w-px bg-border sm:block" />
            <label className="flex flex-1 items-center gap-2 border-t border-border px-3 py-2.5 sm:border-t-0">
              <MapPin className="size-5 text-muted-foreground" aria-hidden />
              <select
                value={filters.locations[0] ?? ""}
                onChange={(e) => updateFilters({ ...filters, locations: e.target.value ? [e.target.value] : [] })}
                aria-label="Location"
                className="h-8 w-full bg-transparent text-base text-ink outline-none"
              >
                <option value="">All locations</option>
                {marketsWithJobs().map((m) => <option key={m.market.slug} value={m.market.slug}>{m.market.name} ({m.count})</option>)}
              </select>
            </label>
            <Button type="submit" size="lg" className="h-11 bg-primary px-8 text-primary-foreground hover:bg-primary-hover">
              Search
            </Button>
          </form>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[280px_1fr] lg:gap-8">
        <FilterPanel
          className="h-fit lg:sticky lg:top-24"
          value={filters}
          onChange={updateFilters}
          resultCount={results.length}
        />

        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="nums font-semibold text-ink">{results.length}</span>{" "}
              {results.length === 1 ? "job" : "jobs"} found
            </p>
            <div className="flex items-center gap-2">
              <span className="hidden text-sm text-muted-foreground sm:inline">Sort by</span>
              <Select value={sort} onValueChange={setSort}>
                <SelectTrigger className="w-44 bg-surface" aria-label="Sort results">
                  <SelectValue>{sortLabels[sort]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="relevant">Most relevant</SelectItem>
                  <SelectItem value="newest">Newest</SelectItem>
                  <SelectItem value="salary">Highest salary</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {filters.category ? (
            <button type="button" onClick={() => updateFilters({ ...filters, category: "", subs: [] })} className="mt-4 mr-2 inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-3 py-1 text-xs font-medium text-ink hover:border-primary">
              {categoryName(filters.category)}<X className="size-3" aria-hidden />
            </button>
          ) : null}
          {activeChips.length ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {activeChips.map((c) => (
                <button
                  key={c.key + c.v}
                  type="button"
                  onClick={() => updateFilters({ ...filters, [c.key]: filters[c.key].filter((x) => x !== c.v) })}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink hover:border-primary"
                >
                  {c.key === "locations" ? (markets.find((m) => m.slug === c.v)?.name ?? c.v) : (subBySlug(filters.category, c.v)?.name ?? c.v)}
                  <X className="size-3" aria-hidden />
                </button>
              ))}
            </div>
          ) : null}

          {visible.length ? (
            <div className="mt-5 grid gap-3 xl:grid-cols-2">
              {visible.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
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

          {pages > 1 ? (
            <nav className="mt-8 flex items-center justify-center gap-1" aria-label="Pagination">
              <button
                type="button"
                disabled={current === 1}
                onClick={() => setPage(current - 1)}
                className="flex size-10 items-center justify-center rounded-lg border border-border bg-surface text-ink disabled:opacity-40"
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
                    "nums size-10 rounded-lg text-sm font-semibold",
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
                className="flex size-10 items-center justify-center rounded-lg border border-border bg-surface text-ink disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight className="size-4" />
              </button>
            </nav>
          ) : null}
        </div>
      </div>
    </div>
  );
}
