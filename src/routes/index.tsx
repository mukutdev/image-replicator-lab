import { SHOW_UPCOMING } from "@/config/features";
import { useFeatureStrictOn } from "@/lib/feature-switches";
import { BrowseAlertBar } from "@/components/jobsanytime/BrowseAlertBar";
import { useNavigate } from "@tanstack/react-router";
import { createFileRoute, Link } from "@tanstack/react-router";
import { findMarket, markets, type Market } from "@/mocks/markets";
import { lazy, Suspense, useDeferredValue, useEffect, useRef, useState, type ReactNode } from "react";
import { dbJobsNear, nearestMarket, useArea } from "@/lib/area";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { listHomeJobs } from "@/lib/db/jobs";
import { publicCountsQuery } from "@/lib/public-queries";
import { PublicJobCard } from "@/components/jobsanytime/PublicJobCard";
import { JobCardSkeleton } from "@/components/motion/Skeletons";
import { FEATURED_MAX, FEATURED_MAX_MOBILE, NEARBY_RADIUS_MILES, featuredSectionTitle, homeAudience } from "@/lib/home-config";
import { areaForText, popularAreas, popularCategoriesByCount, popularSubcategories, searchLocFor, type PopularArea } from "@/lib/area-groups";
import { AreaLink } from "@/components/home/AreaLink";
import {
  ArrowRight,
  FileUp,
  Building2,
  MapPin,
  MessageCircle,
  Search,
  Send,
  Users,
  Check,
  LocateFixed,
} from "lucide-react";
import { useCategories } from "@/config/categories";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/button";
import { alertDestination, jobCount } from "@/lib/audit-behavior";
import { useSessionInfo } from "@/lib/auth";
import { HeroArt, heroPersonUrl as heroHomeUrl } from "@/components/home/HeroArt";
import { EmployerLogos } from "@/components/home/EmployerLogos";
import { HERO_TEXT } from "@/lib/home-copy";
import { seoPageQuery, seoPageHead, SEO_DEFAULTS } from "@/lib/seo-pages";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";
import { HeroHeadline } from "@/components/home/HeroHeadline";
import { EmployerPoints } from "@/components/home/EmployerPoints";
import { GUEST_POST_PATH, startHiring } from "@/lib/hiring-path";
import { scrollRatio, shouldShowWho, whoSeen } from "@/lib/who-popup";
import { JobSearchSuggest } from "@/components/jobsanytime/JobSearchSuggest";
import { suggestionSearch } from "@/lib/job-search-suggest";

// Loaded only after the visitor scrolls halfway down (never part of the first page load).
const WhoAreYouDialog = lazy(() => import("@/components/home/WhoAreYouDialog"));

export const Route = createFileRoute("/")({
  // SEO (#3/#26): the new-jobs list and counts load on the server too, so the first HTML has real job links for Google.
  // They never block the page: a failed read just leaves the browser to load them as before.
  loader: async ({ context }) => {
    const [seo] = await Promise.all([
      context.queryClient.ensureQueryData(seoPageQuery("home")),
      context.queryClient.ensureQueryData({ queryKey: ["home-jobs"], queryFn: () => listHomeJobs(), staleTime: 60_000 }).catch(() => null),
      context.queryClient.ensureQueryData(publicCountsQuery()).catch(() => null),
    ]);
    return seo;
  },
  head: ({ loaderData }) => {
    const head = seoPageHead(loaderData, SEO_DEFAULTS["home"] ?? { title: "JobsAnytime — Jewish Jobs in NY & NJ | Post a free job", description: "Reach 30,000+ job seekers on WhatsApp and JobsAnytime.net. Post a job free, build a free AI resume, and get new jobs by email alerts and WhatsApp." }, "/");
    return { ...head, links: [...head.links, { rel: "preload", as: "image", href: heroHomeUrl, fetchPriority: "high" }] };
  },
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  component: Home,
});






function Home() {
  useCategories();
  const { data: session, known } = useSessionInfo();
  const [area, setArea] = useArea();
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");
  const [searchLocation, setSearchLocation] = useState("");
  const facets = useQuery(publicCountsQuery());
  const homeJobs = useQuery({ queryKey: ["home-jobs"], queryFn: () => listHomeJobs(), staleTime: 60_000 });
  // Aron Dec 13 #4: a place typed in the "Where?" box above updates this list right away (nothing is saved).
  const typed = areaForText(useDeferredValue(searchLocation));
  const listArea = typed?.market ?? area;
  const listAreaName = typed?.label ?? area?.name;
  const featured = dbJobsNear(homeJobs.data ?? [], listArea, FEATURED_MAX);
  const featuredCount = featured.filter(({ job }) => job.post_type === "featured").length;
  // Live counts only: zero-job areas/categories are never offered.
  const liveCategories = facets.data ? popularCategoriesByCount(facets.data.categories, 12) : null;
  const popular = facets.data ? popularSubcategories(facets.data.subs, 6) : null;
  const liveAreas = facets.data ? popularAreas(facets.data.markets, 8) : null;
  const hire = (e: React.MouseEvent) => { e.preventDefault(); startHiring(); };
  // Audit R3 p.4: popup is OFF by default (Admin → Feature switches → "Who are you? popup"); the small alerts bar replaces it.
  const whoOn = useFeatureStrictOn("who_popup");
  const who = useWhoPopup(!!session, known && whoOn);
  const audience = homeAudience(session?.roles ?? []);
  const employer = audience === "employer";
  const seeker = audience === "seeker";

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative overflow-hidden bg-hero-dark px-4 pt-6 sm:px-6 lg:pt-14">
        <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-10">
          <div className="pb-4 lg:pb-16">
            <span className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border border-ink-foreground/20 bg-ink-foreground/10 px-2.5 py-1.5 text-[10px] font-semibold leading-none tracking-[0.04em] text-ink-foreground min-[400px]:px-3 min-[400px]:text-[11px] min-[400px]:tracking-[0.1em] sm:px-4 sm:text-xs sm:tracking-[0.2em]">
              <Users className="size-3.5 shrink-0 text-hero-accent" aria-hidden />
              SERVING JEWISH COMMUNITIES ACROSS AMERICA
            </span>
            {seeker ? (
              // Aron Dec 6: signed-in job seekers see this instead of "Hiring Just Got …" (public homepage unchanged).
              <h1 className="mt-4 text-[2.25rem] font-bold leading-[1.15] text-ink-foreground sm:mt-6 sm:text-5xl lg:text-[3.5rem]">Your dream job is <span className="text-hero-accent">already looking for you.</span></h1>
            ) : (
              <HeroHeadline className="mt-4 text-[2.25rem] font-bold leading-[1.15] text-ink-foreground sm:mt-6 sm:text-5xl lg:text-[3.5rem]" />
            )}
            <p className="mt-3 max-w-xl text-base text-ink-foreground/85 sm:mt-5 sm:text-lg">{HERO_TEXT}</p>

            <div className="mt-5 flex flex-wrap gap-3 sm:mt-7 sm:max-w-2xl [&>*]:min-w-[12rem] [&>*]:flex-[1_1_auto]">
              {seeker ? <>
                <Button asChild size="lg" className="h-14 rounded-xl bg-surface text-base font-semibold text-ink shadow-raised hover:bg-surface/90"><Link to="/candidate/matches"><FileUp className="size-5" aria-hidden />Your matches</Link></Button>
                <Button asChild size="lg" className="h-14 rounded-xl bg-hero-accent text-base font-semibold text-hero-accent-foreground shadow-raised hover:bg-hero-accent/90"><Link to="/candidate/applications"><Building2 className="size-5" aria-hidden />My applications</Link></Button>
              </> : employer ? <>
                <Button asChild size="lg" className="h-14 rounded-xl bg-surface text-base font-semibold text-ink shadow-raised hover:bg-surface/90"><a href={GUEST_POST_PATH} onClick={hire}><Building2 className="size-5" aria-hidden />Post a job</a></Button>
                <Button asChild size="lg" className="h-14 rounded-xl bg-hero-accent text-base font-semibold text-hero-accent-foreground shadow-raised hover:bg-hero-accent/90"><Link to="/employer/jobs"><FileUp className="size-5" aria-hidden />My jobs</Link></Button>
              </> : <>
                <div className="grid gap-1.5"><Button asChild size="lg" className="h-14 whitespace-nowrap px-5 rounded-xl bg-surface text-base font-semibold text-ink shadow-raised hover:bg-surface/90"><Link to="/resume"><FileUp className="size-5" aria-hidden />Create or Upload Your Resume — FREE</Link></Button><p className="text-center text-xs text-ink-foreground/80">Under 2 Minutes • No Experience Needed</p></div>
                <div className="grid gap-1.5"><Button asChild size="lg" className="h-14 whitespace-nowrap px-5 rounded-xl bg-hero-accent text-base font-semibold text-hero-accent-foreground shadow-raised hover:bg-hero-accent/90"><a href={GUEST_POST_PATH} onClick={hire}><Building2 className="size-5" aria-hidden />Post a Job — Free</a></Button><p className="text-center text-xs text-ink-foreground/80">Paid options benefit TorahAnytime</p></div>
              </>}
            </div>

            <p id="home-search-heading" className="mt-6 text-base font-semibold text-ink-foreground">Find a job in your community</p>
            <form
              data-wa-avoid
              aria-labelledby="home-search-heading"
              onSubmit={(e) => { e.preventDefault(); const loc = searchLocFor(searchLocation); void navigate({ to: "/jobs", search: { ...(keyword.trim() ? { q: keyword.trim() } : {}), ...(loc ? { loc } : {}) } }); }}
              className="mt-2 flex max-w-2xl flex-col gap-3 rounded-xl border border-border bg-surface p-3 shadow-card-hover [--ring:var(--brand-600)] sm:flex-row sm:items-end"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-1 pt-1">
                <label htmlFor="home-search-keyword" className="text-xs font-semibold text-ink">What kind of work are you looking for?</label>
                <JobSearchSuggest id="home-search-keyword" label="What kind of work are you looking for?" placeholder="e.g. Bookkeeper, driver" value={keyword} onChange={setKeyword} className="field-ring field-rim rounded-lg px-3 py-2.5 transition focus-within:ring-2 focus-within:ring-primary/25"
                  onChoose={(choice) => {
                    const loc = searchLocFor(searchLocation);
                    if (choice.kind === "category") setKeyword(""); else setKeyword(choice.text);
                    void navigate({ to: "/jobs", search: suggestionSearch(loc ? { loc } : {}, choice) });
                  }} />
              </div>
              <div className="flex flex-1 flex-col gap-1.5 px-1 pt-1">
                <label htmlFor="home-search-location" className="text-xs font-semibold text-ink">Where?</label>
                <span className="field-ring field-rim flex items-center gap-2 rounded-lg px-3 py-2.5 transition focus-within:ring-2 focus-within:ring-primary/25">
                  <MapPin className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  <input
                    id="home-search-location" placeholder="City, area or ZIP" value={searchLocation} onChange={e => setSearchLocation(e.target.value)}
                    className="w-full bg-transparent text-base text-ink outline-none placeholder:text-muted-foreground"
                  />
                </span>
              </div>
              <Button
                type="submit"
                size="lg"
                className="h-12 bg-primary px-8 text-primary-foreground hover:bg-primary-hover"
              >
                Search
              </Button>
            </form>

            {popular === null || popular.length ? <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="text-sm text-ink-foreground/80">Popular:</span>
              {popular === null ? Array.from({ length: 5 }, (_, i) => <span key={i} className="h-7 w-20 animate-pulse rounded-full bg-ink-foreground/10" aria-hidden />) : null}
              {popular?.map((p) => (
                <Link
                  key={`${p.category}/${p.sub}`}
                  to="/jobs" search={{ category: p.category, sub: p.sub }}
                  className="rounded-full border border-ink-foreground/25 bg-ink-foreground/5 px-3 py-1 text-sm text-ink-foreground transition-colors hover:border-ink-foreground/60 hover:bg-ink-foreground/15"
                >
                  {p.name}
                </Link>
              ))}
            </div> : null}
            <p className="mt-5 text-sm text-ink-foreground/80">
              <span className="block">Active in NY &amp; NJ communities now, expanding.</span>
              {!employer ? <Link to="/job-seekers" className="mt-2 inline-flex items-center gap-1 font-semibold text-hero-accent hover:underline">Everything for job seekers<ArrowRight className="size-4" aria-hidden /></Link> : null}
            </p>
          </div>

          <HeroArt />
                </div>
      </section>

      {area ? <section className="border-y border-border bg-surface px-4 py-3 sm:px-6"><p className="mx-auto flex max-w-7xl items-center gap-2 text-sm text-foreground"><MapPin className="size-4 text-primary" aria-hidden />Showing jobs near <span className="font-semibold text-ink">{area.name}</span> · <button type="button" onClick={() => setArea(null)} className="font-semibold text-primary">Change</button></p></section> : null}

      {/* Featured jobs */}
      <Reveal><section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-20">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold leading-tight text-ink sm:text-[2.5rem]">
              {featuredSectionTitle(featuredCount, featured.length, listAreaName)}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground sm:mt-2 sm:text-base">
              {listArea ? `Hiring now within ${NEARBY_RADIUS_MILES} miles of ${typed ? typed.label : listArea.city}.` : "From popular areas. Set your location above to see jobs near you."}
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
              note={listArea && nationwide ? "Featured nationwide" : undefined}
              className={i >= FEATURED_MAX_MOBILE ? "hidden md:flex" : undefined}
            />
          ))}
        </div>
        {!homeJobs.isPending && !homeJobs.isError && !featured.length ? <p className="mt-4 text-sm text-muted-foreground">No featured jobs here yet. <Link to="/jobs" className="text-primary">Browse all jobs</Link></p> : null}
      </section>

      </Reveal>
      <Reveal><EmployerLogos /></Reveal>
      {/* Browse */}
      <Reveal><section className="bg-surface px-4 py-8 sm:px-6 md:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <h2 className="text-2xl font-bold leading-tight text-ink sm:text-[2.5rem]">
              Popular categories
            </h2>
            <p className="mt-2 text-muted-foreground">Pick a field and see every open role in it.</p>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2 md:mt-8 md:grid-cols-4 md:gap-3">
            {!liveCategories ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[60px] rounded-xl" />) : null}
            {liveCategories?.map(({ c, count }) => (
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
                  <span className="line-clamp-2 text-sm font-semibold text-ink">{c.name}</span>
                  <span className="nums block text-xs text-muted-foreground">{jobCount(count)}</span>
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
            <p className="mt-1 text-sm text-muted-foreground sm:mt-2 sm:text-base">Popular areas, close to home. “All …” totals include every neighborhood in that area.</p>
          </div>
          <div className="mx-auto mt-4 grid max-w-4xl grid-cols-2 gap-2 md:mt-6 md:grid-cols-4">
            {!liveAreas ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-9 rounded-full" />) : null}
            {liveAreas?.map((p) => (
              <AreaLink key={p.key} area={p} className="flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-sm transition-colors hover:border-primary hover:bg-surface">
                <MapPin className="size-4 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-semibold text-ink" title={p.group ? `All of ${p.label}, every neighborhood` : undefined}>{p.group ? `All ${p.label.replace(/\s+area$/i, "")}` : p.label}</span>
                <span className="nums text-xs text-muted-foreground">{jobCount(p.count)}</span>
              </AreaLink>
            ))}
          </div>
          <div className="mt-5 text-center">
            <Link to="/locations" className="text-sm font-semibold text-primary hover:text-primary-hover">View all locations →</Link>
          </div>
        </div>
      </section>

      </Reveal>
      <Reveal><section className="bg-hero px-4 py-8 sm:px-6 md:py-14">
        {/* Text left, action right on wide screens so the banner has no empty right half. */}
        <div className="mx-auto flex max-w-7xl flex-col gap-5 md:flex-row md:items-center md:justify-between md:gap-10">
          <div className="min-w-0">
            <h2 className="text-2xl font-bold text-ink">Job alerts by email</h2>
            <p className="mt-3 text-muted-foreground">Get new jobs in your preferred category and community.{SHOW_UPCOMING ? " WhatsApp alerts coming soon." : ""}</p>
          </div>
          <Button asChild size="lg" className="h-12 w-full shrink-0 rounded-xl sm:w-auto"><Link {...alertDestination(session?.roles)}>Manage email alerts</Link></Button>
        </div>
      </section></Reveal>

      {/* Search candidates (free) — sits above the For employers block (Aron, Dec 1). */}
      {!seeker ? <Reveal><section className="px-4 pt-8 sm:px-6 md:pt-20">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 rounded-3xl border border-border bg-surface p-6 shadow-card sm:p-8 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Search className="size-6" aria-hidden /></span>
            <div className="min-w-0">
              <h2 className="text-2xl font-bold text-ink">Search Candidates — Free</h2>
              <p className="mt-1 text-muted-foreground">Browse job seekers in your community who chose to be found by employers.</p>
            </div>
          </div>
          <Button asChild size="lg" className="h-12 w-full shrink-0 rounded-xl sm:w-auto"><Link to="/employer/candidates">Search candidates<ArrowRight className="size-4" aria-hidden /></Link></Button>
        </div>
      </section></Reveal> : null}

      {/* Employer CTA */}
      {!seeker ? <Reveal><section className="px-4 py-8 sm:px-6 md:py-20">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-ink p-8 text-ink-foreground sm:p-14">
          <div className="absolute inset-0 bg-grid" aria-hidden />
          <div className="absolute -right-20 -top-20 size-96 rounded-full bg-primary/30 blur-[100px]" aria-hidden />
          <div className="relative grid items-center gap-10 lg:grid-cols-2">
            <div>
              <SectionTag dark>For employers</SectionTag>
              <h2 className="mt-4 text-[2rem] font-bold leading-tight text-ink-foreground sm:text-5xl">
                We find candidates{" "}<span className="text-gradient">for you.</span>
              </h2>
              <Button asChild size="lg" className="mt-8 h-12 rounded-xl bg-primary px-8 text-primary-foreground hover:bg-primary-hover">
                <a href={GUEST_POST_PATH} onClick={hire}>Post your job free</a>
              </Button>
            </div>
            <EmployerPoints tone="dark" />

          </div>
        </div>
      </section>
      </Reveal> : null}
      {who.open ? <Suspense fallback={null}><WhoAreYouDialog onClose={who.close} /></Suspense> : null}
      {!whoOn ? <BrowseAlertBar /> : null}
    </PublicLayout>
  );
}

/** Opens the "Who are you?" prompt once, at about halfway down, for signed-out visitors who haven't answered. */
function useWhoPopup(signedIn: boolean, known: boolean) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!known || signedIn || whoSeen()) return;
    let done = false;
    const check = () => {
      if (done) return;
      const ratio = scrollRatio(window.scrollY, document.documentElement.scrollHeight, window.innerHeight);
      if (shouldShowWho({ known, signedIn, seen: whoSeen(), ratio })) { done = true; setOpen(true); window.removeEventListener("scroll", check); }
    };
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, [known, signedIn]);
  return { open, close: () => setOpen(false) };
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
    if (!el || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0, rootMargin: "0px 0px -24px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} data-shown={shown} className={`home-reveal ${className ?? ""}`}>
      {children}
    </div>
  );
}

function LocationBar({ area, onChange, areas }: { area: Market | undefined; onChange: (slug: string | null) => void; areas: PopularArea[] | null }) {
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
              {!areas ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-11 w-24 rounded-full" />) : null}
              {areas?.slice(0, 4).map((p) => (
                <button key={p.key} type="button" onClick={() => pick(p.center)} className="min-h-11 rounded-full border border-border bg-background px-4 py-1 text-sm text-foreground hover:border-primary hover:text-primary">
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
