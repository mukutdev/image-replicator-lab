import { createFileRoute, Link } from "@tanstack/react-router";
import { findMarket, jobsInMarket, markets, type Market } from "@/mocks/markets";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { featuredNear, nearestMarket, useArea } from "@/lib/area";
import { FEATURED_MAX, FEATURED_MAX_MOBILE, NEARBY_RADIUS_MILES, POPULAR_AREAS, TRUST_STATS } from "@/lib/home-config";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Calculator,
  ClipboardList,
  GraduationCap,
  HeartPulse,
  Laptop,
  MapPin,
  MessageCircle,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  UserPlus,
  Check,
  LocateFixed,
} from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/button";
import { CompanyLogo, JobCard, MatchBadge } from "@/components/jobsanytime";
import { jobs } from "@/mocks";
import heroPerson from "@/assets/hero-person.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JobsAnytime | Jobs and Hiring in Jewish Communities Nationwide" },
      {
        name: "description",
        content:
          "AI-matched jobs and candidates across Jewish communities nationwide, with instant WhatsApp job alerts.",
      },
      {
        property: "og:title",
        content: "JobsAnytime | Jobs and Hiring in Jewish Communities Nationwide",
      },
      {
        property: "og:description",
        content:
          "AI-matched jobs and candidates across Jewish communities nationwide, with instant WhatsApp job alerts.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "https://jobsanytime.mukutdev.site/" },
    ],
  }),
  component: Home,
});

const popular = ["Sales", "Office Admin", "Driver", "Bookkeeper", "Warehouse", "Remote"];

const categories = [
  { name: "Sales", icon: ShoppingBag },
  { name: "Administration", icon: ClipboardList },
  { name: "Logistics", icon: Truck },
  { name: "Finance", icon: Calculator },
  { name: "Healthcare", icon: HeartPulse },
  { name: "Education", icon: GraduationCap },
  { name: "Technology", icon: Laptop },
  { name: "Operations", icon: Briefcase },
];


const testimonials = [
  { name: "Dina Weiss", role: "HR Manager, Bergen Care Group", quote: "We filled two nursing roles in under a week. The shortlist was spot on and every pick came with a clear reason." },
  { name: "Yossi Klein", role: "Owner, Monsey Provisions", quote: "I posted a warehouse job at night and had five strong candidates by the morning. No more sorting through piles of resumes." },
  { name: "Rachel Stern", role: "Principal, Lakewood Learning Academy", quote: "The candidates actually lived nearby and matched our schedule. That alone saved us hours of calls." },
  { name: "Michael Chen", role: "CTO, Northline Software", quote: "The match reasons are honest. We interviewed fewer people and hired faster than with any job board we used before." },
  { name: "Leah Goldberg", role: "Operations Lead, Williamsburg Works", quote: "Contacting the top matches directly made all the difference. Our project manager started within ten days." },
  { name: "David Rosen", role: "Partner, Havenbridge Capital", quote: "Clean, simple and local. JobsAnytime understands Jewish communities better than the big national sites." },
];

const countBy = (key: "category" | "city", value: string) =>
  jobs.filter((j) => j[key] === value).length;

function Home() {
  const [area, setArea] = useArea();
  const featured = featuredNear(jobs, area, FEATURED_MAX);

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative overflow-hidden bg-hero px-4 pt-8 sm:px-6 lg:pt-16">
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="pb-4 lg:pb-20">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-semibold tracking-[0.2em] text-ink">
              <Sparkles className="size-3.5 text-primary" aria-hidden />
              SMARTER JOB SEARCH · NATIONWIDE
            </span>
            <h1 className="mt-6 text-[2.25rem] font-bold leading-[1.1] text-ink sm:text-5xl lg:text-[3.5rem]">
              Find work that <span className="text-gradient">fits you.</span>
              <br />
              Hire people who <span className="text-gradient">fit your team.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
              AI matches you with the right jobs and the right people, then sends every new match
              straight to your WhatsApp.
            </p>

            <form
              onSubmit={(e) => e.preventDefault()}
              className="mt-8 flex max-w-2xl flex-col gap-2 rounded-xl border border-border bg-surface p-2 shadow-card-hover sm:flex-row sm:items-center"
            >
              <label className="flex flex-1 items-center gap-2 px-3 py-3">
                <Search className="size-5 text-muted-foreground" aria-hidden />
                <input
                  placeholder="Job title or keyword"
                  className="w-full bg-transparent text-base text-ink outline-none placeholder:text-muted-foreground"
                />
              </label>
              <div className="hidden h-8 w-px bg-border sm:block" />
              <label className="flex flex-1 items-center gap-2 border-t border-border px-3 py-3 sm:border-t-0">
                <MapPin className="size-5 text-muted-foreground" aria-hidden />
                <input
                  placeholder="Location"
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
                  to="/jobs"
                  className="rounded-full border border-border bg-surface px-3 py-1 text-sm text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  {p}
                </Link>
              ))}
            </div>
            <p className="mt-5 text-sm text-muted-foreground">
              Trusted by <span className="nums font-semibold text-ink">{TRUST_STATS.jobSeekers}</span> job seekers across{" "}
              <span className="nums font-semibold text-ink">{TRUST_STATS.communities}</span> communities
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-md self-end lg:max-w-none">
            <div className="absolute inset-x-6 bottom-0 top-16 rounded-t-[10rem] bg-primary/10" />
            <img
              src={heroPerson}
              alt="Job seeker smiling while browsing jobs on a laptop"
              width={1024}
              height={1152}
              className="relative mx-auto w-full max-w-md"
            />
            <div className="absolute right-0 top-20 flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 shadow-card-hover">
              <span className="flex size-8 items-center justify-center rounded-full bg-match-strong text-match-strong-foreground">
                <BadgeCheck className="size-4" aria-hidden />
              </span>
              <div>
                <p className="text-xs font-semibold text-ink">Strong Match</p>
                <p className="nums text-xs text-muted-foreground">5 yrs sales · Lakewood</p>
              </div>
            </div>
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
          {featured.map(({ job, nationwide }, i) => (
            <JobCard
              key={job.id}
              job={job}
              hideSave
              note={area && nationwide ? "Featured nationwide" : undefined}
              className={i >= FEATURED_MAX_MOBILE ? "hidden md:flex" : undefined}
            />
          ))}
        </div>
      </section>

      {/* Match demo */}
      <section className="relative overflow-hidden bg-ink px-4 py-8 text-ink-foreground sm:px-6 md:py-24">
        <div className="absolute left-1/2 top-1/3 size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-[120px]" aria-hidden />
        <div className="relative mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <SectionTag dark>The match engine</SectionTag>
            <h2 className="mt-3 text-2xl font-bold leading-tight text-ink-foreground sm:text-[2.5rem]">
              One engine. Two sides. Every match explained.
            </h2>
            <p className="mt-2 text-ink-foreground/65 sm:mt-4">
              AI matches every new job with the right people, and tells you why.
            </p>
          </div>

          <Reveal className="mt-6 md:mt-12">
            <div className="grid items-center gap-4 lg:grid-cols-[1fr_auto_1fr]">
              <div className="rounded-2xl bg-surface p-5 text-foreground">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Candidate</p>
                <div className="mt-3 flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-full bg-ink text-sm font-semibold text-ink-foreground">CR</span>
                  <div>
                    <p className="font-semibold text-ink">Chana R.</p>
                    <p className="flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="size-3.5" aria-hidden />Lakewood, NJ · Available now</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {["Showroom sales", "Customer service", "Furniture", "Bilingual"].map((t) => (
                    <span key={t} className="rounded-md bg-background px-2 py-1 text-xs font-medium text-foreground">{t}</span>
                  ))}
                </div>
              </div>

              <div className="mx-auto flex w-full max-w-xs flex-col items-center gap-2 lg:w-56">
                <span className="h-4 w-px bg-ink-foreground/25 lg:hidden" aria-hidden />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-match-strong px-4 py-1.5 text-sm font-semibold text-match-strong-foreground">
                  <Sparkles className="size-4" aria-hidden />Strong match
                </span>
                <ul className="space-y-1 text-sm text-ink-foreground/80">
                  {["5 yrs showroom sales", "10 min away", "Pay fits"].map((r) => (
                    <li key={r} className="flex items-center gap-1.5"><Check className="size-4 text-accent-cyan" aria-hidden />{r}</li>
                  ))}
                </ul>
                <span className="h-4 w-px bg-ink-foreground/25 lg:hidden" aria-hidden />
              </div>

              <div className="rounded-2xl bg-surface p-5 text-foreground">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Job</p>
                <div className="mt-3 flex items-center gap-3">
                  <CompanyLogo id="co_03" size="md" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">Showroom Sales Associate</p>
                    <p className="text-sm text-muted-foreground">Lakewood Home Furnishings</p>
                  </div>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">Lakewood, NJ · Full-time · <span className="nums font-semibold text-ink">$20–24/hr</span></p>
              </div>
            </div>
          </Reveal>

          <div className="mt-4 grid gap-4 md:mt-6 lg:grid-cols-[1.3fr_1fr]">
            <Reveal className="rounded-2xl border border-ink-foreground/10 bg-ink-foreground/[0.04] p-5">
              <p className="font-semibold">Top candidates for Showroom Sales Associate</p>
              <ul className="mt-3 divide-y divide-ink-foreground/10">
                {([
                  { i: "CR", n: "Chana R.", t: "strong", w: "Five years selling furniture in a Lakewood showroom." },
                  { i: "MK", n: "Moshe K.", t: "good", w: "Strong retail record, about 25 minutes away." },
                  { i: "DS", n: "Devora S.", t: "potential", w: "Great with customers, new to furniture sales." },
                ] as const).map((c) => (
                  <li key={c.n} className="flex items-start gap-3 py-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink-foreground/10 text-xs font-semibold">{c.i}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{c.n}</p>
                        <MatchBadge tier={c.t} />
                      </div>
                      <p className="mt-0.5 text-sm text-ink-foreground/65">{c.w}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Reveal>

            <Reveal className="flex flex-col gap-3">
              <div className="max-w-sm rounded-xl rounded-tl-none bg-wa-bubble p-3 text-[13px] leading-snug text-wa-text">
                <p className="text-[11px] font-semibold text-wa-green">WhatsApp · JobsAnytime</p>
                <p className="mt-1">🔔 New job match near you: <span className="font-semibold">Showroom Sales Associate</span> · Lakewood · <span className="nums">$20–24/hr</span></p>
                <p className="mt-1 font-semibold text-wa-link">View job</p>
              </div>
              <div className="rounded-xl bg-surface p-4 text-foreground">
                <p className="text-xs text-muted-foreground">Email · alerts@jobsanytime</p>
                <p className="mt-1 text-sm font-semibold text-ink">New job match near you</p>
                <p className="mt-1 text-sm text-muted-foreground">Showroom Sales Associate · Lakewood · <span className="nums">$20–24/hr</span></p>
                <span className="mt-3 inline-flex rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">View job</span>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Browse */}
      <section className="bg-surface px-4 py-8 sm:px-6 md:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <h2 className="text-2xl font-bold leading-tight text-ink sm:text-[2.5rem]">
              Browse by category
            </h2>
            <p className="mt-2 text-muted-foreground">Pick a field and see every open role in it.</p>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 md:mt-10 md:grid-cols-4 md:gap-4">
            {categories.map((c) => (
              <Link
                key={c.name}
                to="/jobs"
                className="group flex flex-col items-center rounded-2xl border border-border bg-background p-6 text-center transition-all hover:-translate-y-1 hover:border-primary/30 hover:bg-surface hover:shadow-card-hover"
              >
                <span className="flex size-14 items-center justify-center rounded-2xl bg-surface text-primary shadow-sm transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <c.icon className="size-6" aria-hidden />
                </span>
                <p className="mt-4 font-semibold text-ink">{c.name}</p>
                <p className="nums mt-1 text-sm text-muted-foreground">{countBy("category", c.name)} open jobs</p>
              </Link>
            ))}
          </div>

          <div className="mt-10 text-center md:mt-24">
            <h2 className="text-2xl font-bold leading-tight text-ink sm:text-[2.5rem]">
              Browse by location
            </h2>
            <p className="mt-1 text-sm text-muted-foreground sm:mt-2 sm:text-base">Popular areas, close to home.</p>
          </div>
          <div className="mx-auto mt-5 grid max-w-3xl grid-cols-2 gap-3 md:mt-8 md:grid-cols-4">
            {POPULAR_AREAS.map((p) => (
              <Link key={p.slug} to="/jobs/location/$slug" params={{ slug: p.slug }} className="flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-3 transition-colors hover:border-primary hover:bg-surface">
                <MapPin className="size-4 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-semibold text-ink">{p.label}</span>
                <span className="nums text-xs text-muted-foreground">{jobsInMarket(p.slug).length} jobs</span>
              </Link>
            ))}
          </div>
          <div className="mt-5 text-center">
            <Link to="/locations" className="text-sm font-semibold text-primary hover:text-primary-hover">View all locations →</Link>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="overflow-hidden py-8 md:py-28">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-bold leading-tight text-ink sm:text-[2.5rem]">What Employers Say</h2>
          <p className="mt-2 text-muted-foreground">Hiring teams across Jewish communities nationwide, in their own words.</p>
        </div>
        <div className="group relative mt-6 md:mt-12 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
          <div className="flex w-max animate-marquee gap-5 group-hover:[animation-play-state:paused]">
            {[...testimonials, ...testimonials].map((t, i) => (
              <figure key={i} className="flex w-[340px] shrink-0 flex-col rounded-2xl border border-border bg-surface p-6">
                <div className="flex gap-0.5">
                  {Array.from({ length: 5 }).map((_, k) => (
                    <Star key={k} className="size-4 fill-featured text-featured" aria-hidden />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-foreground">"{t.quote}"</blockquote>
                <figcaption className="mt-6 flex items-center gap-3 border-t border-border pt-4">
                  <span className="flex size-10 items-center justify-center rounded-full bg-ink text-xs font-semibold text-ink-foreground">
                    {t.name.split(" ").map((w) => w[0]).join("")}
                  </span>
                  <div className="text-left">
                    <p className="text-sm font-semibold text-ink">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.role}</p>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* WhatsApp */}
      <section className="bg-hero px-4 py-8 sm:px-6 md:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
          <div>
            <SectionTag>04 · WhatsApp alerts</SectionTag>
            <h2 className="mt-4 text-2xl font-bold text-ink sm:text-[2rem] sm:leading-tight">
              New matches, right where you already chat
            </h2>
            <p className="mt-4 text-base text-muted-foreground">
              Get an instant message the moment a job that fits you is posted. No app to check, no
              inbox to dig through.
            </p>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="mt-8 border-primary text-primary hover:bg-match-strong hover:text-primary"
            >
              <Link to="/signup">
                <MessageCircle className="size-5" aria-hidden />
                Get job alerts on WhatsApp
              </Link>
            </Button>
          </div>

          <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-[2.75rem] border-[10px] border-ink bg-wa-bg shadow-card-hover">
            <div className="flex items-center justify-between bg-wa-header px-5 pt-2 text-[11px] font-semibold text-wa-text">
              <span className="nums">9:41</span>
              <span>●●● 5G</span>
            </div>
            <div className="flex items-center gap-3 bg-wa-header px-3 py-2.5 text-wa-text">
              <ArrowRight className="size-5 rotate-180" aria-hidden />
              <span className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                JA
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">JobsAnytime</p>
                <p className="truncate text-[11px] text-wa-muted">Official job alerts</p>
              </div>
              <Search className="size-4 text-wa-muted" aria-hidden />
            </div>
            <div className="min-h-[420px] space-y-3 px-3 py-4 text-wa-text">
              <p className="mx-auto w-fit rounded-md bg-wa-bubble px-3 py-1 text-[11px] text-wa-muted">
                Today
              </p>
              <div className="max-w-[88%] rounded-lg rounded-tl-none bg-wa-bubble p-2.5 text-[13px] leading-snug">
                <p>Hi Sarah 👋 We found 3 new jobs this week.</p>
                <p className="mt-1 text-right text-[10px] text-wa-muted">9:12 AM</p>
              </div>
              <div className="max-w-[92%] overflow-hidden rounded-lg rounded-tl-none bg-wa-bubble text-[13px] leading-snug">
                <div className="p-2.5">
                  <p className="font-semibold">🔔 New job that matches you:</p>
                  <p className="mt-2 font-bold">Showroom Salesperson</p>
                  <p>💵 <span className="nums font-semibold">$65,000+</span></p>
                  <p>📍 Lakewood, NJ | Full-time</p>
                  <p className="mt-2">
                    ✅ <span className="font-semibold text-wa-green">Strong Match</span> — your
                    retail experience fits.
                  </p>
                  <p className="mt-1 text-right text-[10px] text-wa-muted">9:41 AM</p>
                </div>
                <div className="border-t border-wa-bg py-2 text-center text-sm font-semibold text-wa-link">
                  View Job
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-wa-bg px-2 pb-4">
              <div className="flex-1 rounded-full bg-wa-header px-4 py-2 text-xs text-wa-muted">
                Message
              </div>
              <span className="flex size-9 items-center justify-center rounded-full bg-wa-green text-wa-bg">
                <Send className="size-4" aria-hidden />
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Employer CTA */}
      <section className="px-4 py-8 sm:px-6 md:py-28">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-ink p-8 text-ink-foreground sm:p-14">
          <div className="absolute inset-0 bg-grid" aria-hidden />
          <div className="absolute -right-20 -top-20 size-96 rounded-full bg-primary/30 blur-[100px]" aria-hidden />
          <div className="relative grid items-center gap-10 lg:grid-cols-2">
            <div>
              <SectionTag dark>For employers</SectionTag>
              <h2 className="mt-4 text-[2rem] font-bold leading-tight text-ink-foreground sm:text-5xl">
                We find candidates <span className="text-gradient">for you.</span>
              </h2>
              <p className="mt-4 max-w-md text-ink-foreground/65">
                Post once. The engine ranks local talent and hands you a shortlist with the reasons
                behind each pick.
              </p>
              <Button asChild size="lg" className="mt-8 h-12 rounded-xl bg-primary px-8 text-primary-foreground hover:bg-primary-hover">
                <Link to="/employer/jobs/new">Post a Job</Link>
              </Button>
            </div>
            <div className="rounded-2xl border border-ink-foreground/10 bg-ink-foreground/[0.04] p-4 backdrop-blur">
              <div className="flex items-center justify-between px-2 pb-3 font-mono text-[11px] text-ink-foreground/55">
                <span>shortlist · Showroom Salesperson</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 animate-pulse-dot rounded-full bg-wa-green" /> ranking
                </span>
              </div>
              {[
                { i: "SL", n: "Sarah L.", r: "6 yrs retail · 12 min away", s: "Strong Match" },
                { i: "MK", n: "Moshe K.", r: "Furniture sales · Lakewood", s: "Strong Match" },
                { i: "RB", n: "Rachel B.", r: "Showroom lead · bilingual", s: "Good Match" },
              ].map((c) => (
                <div key={c.n} className="flex items-center gap-3 rounded-xl px-2 py-3 odd:bg-ink-foreground/[0.03]">
                  <span className="flex size-10 items-center justify-center rounded-full bg-ink-foreground/10 text-xs font-semibold">
                    {c.i}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{c.n}</p>
                    <p className="truncate text-xs text-ink-foreground/55">{c.r}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-accent-cyan/15 px-2.5 py-0.5 text-xs font-semibold text-accent-cyan">{c.s}</span>
                </div>
              ))}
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
                  className="h-10 w-full bg-transparent text-base text-ink outline-none placeholder:text-muted-foreground"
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
              <Button type="button" variant="outline" onClick={useMyLocation} className="h-10">
                <LocateFixed className="size-4" aria-hidden />Use my location
              </Button>
            </form>
            <div className="flex flex-wrap gap-2">
              {POPULAR_AREAS.map((p) => (
                <button key={p.slug} type="button" onClick={() => pick(p.slug)} className="rounded-full border border-border bg-background px-3 py-1 text-sm text-foreground hover:border-primary hover:text-primary">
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
