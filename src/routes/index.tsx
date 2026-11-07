import { SHOW_UPCOMING } from "@/config/features";
import { useNavigate } from "@tanstack/react-router";
import { createFileRoute, Link } from "@tanstack/react-router";
import { findMarket, markets, type Market } from "@/mocks/markets";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { dbJobsNear, nearestMarket, useArea } from "@/lib/area";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { listHomeJobs } from "@/lib/db/jobs";
import { publicCountsQuery } from "@/lib/public-queries";
import { PublicJobCard } from "@/components/jobsanytime/PublicJobCard";
import { JobCardSkeleton } from "@/components/motion/Skeletons";
import { FEATURED_MAX, FEATURED_MAX_MOBILE, NEARBY_RADIUS_MILES, POPULAR_AREAS } from "@/lib/home-config";
import {
  ArrowRight,
  MapPin,
  MessageCircle,
  Search,
  Send,
  Users,
  Check,
  LocateFixed,
} from "lucide-react";
import { popularCategories, useCategories } from "@/config/categories";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/button";
import { alertDestination, jobCount } from "@/lib/audit-behavior";
import { useSessionInfo } from "@/lib/auth";
import heroHomeUrl from "@/assets/hero-home-original-transparent.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JobsAnytime: Jobs across Jewish communities" },
      { name: "description", content: "Find jobs or hire in Brooklyn, Lakewood, Monsey and beyond. Post a job free in minutes." },
      { property: "og:title", content: "JobsAnytime: Jobs across Jewish communities" },
      { property: "og:description", content: "Find jobs or hire in Brooklyn, Lakewood, Monsey and beyond. Post a job free in minutes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "https://jobsanytime.mukutdev.site/" },
    ],
    links: [
      { rel: "preload", as: "image", href: heroHomeUrl, fetchPriority: "high" },
      { rel: "canonical", href: "https://jobsanytime.mukutdev.site/" },
    ],
  }),
  component: Home,
});

const popular = ["Sales", "Office Admin", "Driver", "Bookkeeper", "Warehouse", "Remote"];





function Home() {
  useCategories();
  const { data: session } = useSessionInfo();
  const [area, setArea] = useArea();
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");
  const [searchLocation, setSearchLocation] = useState("");
  const facets = useQuery(publicCountsQuery());
  const homeJobs = useQuery({ queryKey: ["home-jobs"], queryFn: () => listHomeJobs(), staleTime: 60_000 });
  const featured = dbJobsNear(homeJobs.data ?? [], area, FEATURED_MAX);

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative overflow-hidden bg-hero px-4 pt-8 sm:px-6 lg:pt-16">
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="pb-4 lg:pb-20">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-semibold tracking-[0.2em] text-ink">
              <Users className="size-3.5 text-primary" aria-hidden />
              SERVING JEWISH COMMUNITIES ACROSS AMERICA, AND GROWING
            </span>
            <h1 className="mt-6 text-[2.25rem] font-bold leading-[1.1] text-ink sm:text-5xl lg:text-[3.5rem]">
              Hiring Just Got{" "}<span className="text-gradient">Easier.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
              Find local jobs and hire across Jewish communities. Get new jobs by email.
              {SHOW_UPCOMING ? "AI matching and WhatsApp alerts are coming soon." : "Explore jobs matched to your profile."}
            </p>

            <form
              onSubmit={(e) => { e.preventDefault(); void navigate({ to: "/jobs", search: { q: keyword.trim() || undefined, loc: findMarket(searchLocation)?.slug } }); }}
              className="mt-8 flex max-w-2xl flex-col gap-2 rounded-xl border border-border bg-surface p-2 shadow-card-hover sm:flex-row sm:items-center"
            >
              <label className="flex flex-1 items-center gap-2 px-3 py-3">
                <Search className="size-5 text-muted-foreground" aria-hidden />
                <input
                  placeholder="Job title or keyword" aria-label="Job title or keyword" value={keyword} onChange={e => setKeyword(e.target.value)}
                  className="w-full bg-transparent text-base text-ink outline-none placeholder:text-muted-foreground"
                />
              </label>
              <div className="hidden h-8 w-px bg-border sm:block" />
              <label className="flex flex-1 items-center gap-2 border-t border-border px-3 py-3 sm:border-t-0">
                <MapPin className="size-5 text-muted-foreground" aria-hidden />
                <input
                  placeholder="Location" aria-label="Search location" value={searchLocation} onChange={e => setSearchLocation(e.target.value)}
                  className="w-full bg-transparent text-base text-ink outline-none placeholder:text-muted-foreground"
                />
              </label>
              <Button
                type="submit"
                size="lg"
                className="h-12 bg-primary px-8 text-primary-foreground hover:bg-primary-hover"
              >
                Search
              </Button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">Popular:</span>
              {popular.map((p) => (
                <Link
                  key={p}
                  to="/jobs" search={{ q: p }}
                  className="rounded-full border border-border bg-surface px-3 py-1 text-sm text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  {p}
                </Link>
              ))}
            </div>
            <p className="mt-5 text-sm text-muted-foreground">
              <span className="block">Active in NY &amp; NJ communities now, expanding.</span>
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-xl">
            <img
              src={heroHomeUrl}
              alt="Job seeker with a laptop, a teal arch, and three floating job-search cards"
              width={1536}
              height={1024}
              fetchPriority="high"
              decoding="async"
              className="relative w-full object-contain drop-shadow-2xl"
            />
          </div>
        </div>
      </section>

      <LocationBar area={area} onChange={setArea} />

      {/* Featured jobs */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-20">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold leading-tight text-ink sm:text-[2.5rem]">
              {area ? `Featured jobs near ${area.name}` : "Featured jobs"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground sm:mt-2 sm:text-base">
              {area ? `Hiring now within ${NEARBY_RADIUS_MILES} miles of ${area.city}.` : "From popular areas. Set your location above to see jobs near you."}
            </p>
          </div>
          <Link
            to="/jobs"
            className="group inline-flex w-fit items-center gap-2 rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:border-primary hover:text-primary"
          >
            View all jobs
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        </div>
        <div className="mt-5 grid gap-3 md:mt-8 md:grid-cols-2 lg:grid-cols-3">
          {homeJobs.isPending && Array.from({ length: FEATURED_MAX }, (_, i) => (
            <JobCardSkeleton key={i} className={i >= FEATURED_MAX_MOBILE ? "hidden md:block" : undefined} />
          ))}
          {homeJobs.isError && <p className="text-sm text-muted-foreground">Couldn't load jobs right now. <Link to="/jobs" className="text-primary underline">See all jobs</Link></p>}
          {featured.map(({ job, nationwide }, i) => (
            <PublicJobCard
              key={job.id}
              job={job}
              index={i}
              note={area && nationwide ? "Featured nationwide" : undefined}
              className={i >= FEATURED_MAX_MOBILE ? "hidden md:flex" : undefined}
            />
          ))}
        </div>
        {!homeJobs.isPending && !homeJobs.isError && !featured.length ? <p className="mt-4 text-sm text-muted-foreground">No featured jobs here yet. <Link to="/jobs" className="text-primary">Browse all jobs</Link></p> : null}
      </section>

      {/* Browse */}
      <section className="bg-surface px-4 py-8 sm:px-6 md:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <h2 className="text-2xl font-bold leading-tight text-ink sm:text-[2.5rem]">
              Popular categories
            </h2>
            <p className="mt-2 text-muted-foreground">Pick a field and see every open role in it.</p>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2 md:mt-8 md:grid-cols-4 md:gap-3">
            {popularCategories().map((c) => (
              <Link
                key={c.slug}
                to="/jobs/category/$slug"
                params={{ slug: c.slug }}
                className="group flex items-center gap-3 rounded-xl border border-border bg-background p-3 transition-colors hover:border-primary/30 hover:bg-surface"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <c.icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{c.name}</span>
                  <span className="nums block text-xs text-muted-foreground">{facets.data ? jobCount(facets.data.categories[c.slug] ?? 0) : <span aria-hidden className="block h-3 w-12 animate-pulse rounded bg-muted" />}</span>
                </span>
              </Link>
            ))}
          </div>
          <div className="mt-6 text-center">
            <Link to="/categories" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-hover">View all categories<ArrowRight className="size-4" aria-hidden /></Link>
          </div>

          <div className="mt-10 text-center md:mt-16">
            <h2 className="text-2xl font-bold leading-tight text-ink sm:text-[2.5rem]">
              Browse by location
            </h2>
            <p className="mt-1 text-sm text-muted-foreground sm:mt-2 sm:text-base">Popular areas, close to home.</p>
          </div>
          <div className="mx-auto mt-4 grid max-w-3xl grid-cols-2 gap-2 md:mt-6 md:grid-cols-4">
            {POPULAR_AREAS.map((p) => (
              <Link key={p.slug} to="/jobs/location/$slug" params={{ slug: p.slug }} className="flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-sm transition-colors hover:border-primary hover:bg-surface">
                <MapPin className="size-4 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-semibold text-ink">{p.label}</span>
                <span className="nums text-xs text-muted-foreground">{facets.data ? jobCount(facets.data.markets[p.slug] ?? 0) : <span aria-hidden className="block h-3 w-8 animate-pulse rounded bg-muted" />}</span>
              </Link>
            ))}
          </div>
          <div className="mt-5 text-center">
            <Link to="/locations" className="text-sm font-semibold text-primary hover:text-primary-hover">View all locations →</Link>
          </div>
        </div>
      </section>

      <section className="bg-hero px-4 py-8 sm:px-6 md:py-16"><div className="mx-auto max-w-6xl"><h2 className="text-2xl font-bold text-ink">Job alerts by email</h2><p className="mt-3 text-muted-foreground">Get new jobs in your preferred category and community.{SHOW_UPCOMING ? " WhatsApp alerts coming soon." : ""}</p><Button asChild variant="outline" className="mt-5"><Link {...alertDestination(session?.roles)}>Manage email alerts</Link></Button></div></section>

      {/* Employer CTA */}
      <section className="px-4 py-8 sm:px-6 md:py-28">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-ink p-8 text-ink-foreground sm:p-14">
          <div className="absolute inset-0 bg-grid" aria-hidden />
          <div className="absolute -right-20 -top-20 size-96 rounded-full bg-primary/30 blur-[100px]" aria-hidden />
          <div className="relative grid items-center gap-10 lg:grid-cols-2">
            <div>
              <SectionTag dark>For employers</SectionTag>
              <h2 className="mt-4 text-[2rem] font-bold leading-tight text-ink-foreground sm:text-5xl">
                We find candidates{" "}<span className="text-gradient">for you.</span>
              </h2>
              <p className="mt-4 max-w-md text-ink-foreground/65">
                Post a job and review real applications in one place.{SHOW_UPCOMING ? " AI candidate shortlists are coming soon." : " Check suggested candidates for your live jobs."}
              </p>
              <Button asChild size="lg" className="mt-8 h-12 rounded-xl bg-primary px-8 text-primary-foreground hover:bg-primary-hover">
                <Link to="/employer/jobs/new">Post your job free</Link>
              </Button>
            </div>

          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

function SectionTag({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] ${dark ? "text-accent-cyan" : "text-primary"}`}
    >
      <span className="h-px w-6 bg-current" aria-hidden />
      {children}
    </span>
  );
}

function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`${className ?? ""} motion-safe:transition-all motion-safe:duration-700 ${shown ? "opacity-100 translate-y-0" : "motion-safe:translate-y-4 motion-safe:opacity-0"}`}>
      {children}
    </div>
  );
}

function LocationBar({ area, onChange }: { area: Market | undefined; onChange: (slug: string | null) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const s = q.trim().toLowerCase();
  const list = s.length < 2 ? [] : markets.filter((m) => m.name.toLowerCase().includes(s) || m.zips.some((z) => z.startsWith(s))).slice(0, 6);
  const pick = (slug: string) => { onChange(slug); setQ(""); setOpen(false); setMsg(""); };
  const useMyLocation = () => {
    if (!("geolocation" in navigator)) { setMsg("Location isn't available. Type your area instead."); return; }
    setMsg("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (p) => { const m = nearestMarket(p.coords.latitude, p.coords.longitude); if (m) pick(m.slug); },
      () => setMsg("Location access was denied. Type your area instead."),
    );
  };

  return (
    <section className="border-y border-border bg-surface px-4 py-4 sm:px-6">
      <div className="mx-auto max-w-7xl">
        {area ? (
          <p className="flex items-center gap-2 text-sm text-foreground sm:text-base">
            <MapPin className="size-4 text-primary" aria-hidden />
            Showing jobs near <span className="font-semibold text-ink">{area.name}</span> ·
            <button type="button" onClick={() => onChange(null)} className="font-semibold text-primary hover:text-primary-hover">Change</button>
          </p>
        ) : (
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <p className="font-semibold text-ink">Where are you looking for work?</p>
            <form
              className="relative flex flex-1 flex-col gap-2 sm:flex-row"
              onSubmit={(e) => { e.preventDefault(); const m = list[0] ?? findMarket(q); if (m) pick(m.slug); else setMsg("We couldn't find that area. Try a city or ZIP."); }}
            >
              <label className="flex flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3">
                <MapPin className="size-4 text-muted-foreground" aria-hidden />
                <input
                  value={q} maxLength={60} placeholder="City, community or ZIP" aria-label="Your area" autoComplete="off"
                  role="combobox" aria-expanded={open && list.length > 0} aria-controls="area-list"
                  onChange={(e) => { setQ(e.target.value); setOpen(true); }}
                  onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
                  className="h-11 w-full bg-transparent text-base text-ink outline-none placeholder:text-muted-foreground"
                />
              </label>
              {open && list.length ? (
                <ul id="area-list" role="listbox" className="absolute left-0 top-11 z-20 w-full overflow-hidden rounded-lg border border-border bg-surface shadow-card-hover sm:w-80">
                  {list.map((m) => (
                    <li key={m.slug} role="option" aria-selected={false}>
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(m.slug)} className="w-full px-3 py-2 text-left text-sm text-ink hover:bg-background">{m.name}</button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <Button type="button" variant="outline" onClick={useMyLocation} className="h-11">
                <LocateFixed className="size-4" aria-hidden />Use my location
              </Button>
            </form>
            <div className="flex flex-wrap gap-2">
              {POPULAR_AREAS.map((p) => (
                <button key={p.slug} type="button" onClick={() => pick(p.slug)} className="min-h-11 rounded-full border border-border bg-background px-4 py-1 text-sm text-foreground hover:border-primary hover:text-primary">
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}
        {msg && !area ? <p className="mt-2 text-sm text-muted-foreground" role="status">{msg}</p> : null}
      </div>
    </section>
  );
}
