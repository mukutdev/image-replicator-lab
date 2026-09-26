import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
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
  ArrowUpRight,
  Cpu,
  ScanSearch,
} from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/button";
import { companyById, formatSalary, jobs, jobTypeLabels, workModeLabels } from "@/mocks";
import heroPerson from "@/assets/hero-person.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JobsAnytime — Find work that fits. Hire people who fit." },
      {
        name: "description",
        content:
          "AI-matched jobs and candidates across the NY/NJ tristate area, with instant WhatsApp job alerts.",
      },
      { property: "og:title", content: "JobsAnytime — AI hiring for the NY/NJ tristate area" },
      {
        property: "og:description",
        content: "Get matched to jobs in Brooklyn, Lakewood, Monsey and more. Alerts on WhatsApp.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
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

const locations = [
  { name: "Brooklyn", state: "NY" },
  { name: "Manhattan", state: "NY" },
  { name: "Williamsburg", state: "NY" },
  { name: "Monsey", state: "NY" },
  { name: "Monroe", state: "NY" },
  { name: "Lakewood", state: "NJ" },
  { name: "Passaic", state: "NJ" },
];

const testimonials = [
  { name: "Dina Weiss", role: "HR Manager, Bergen Care Group", quote: "We filled two nursing roles in under a week. The shortlist was spot on and every pick came with a clear reason." },
  { name: "Yossi Klein", role: "Owner, Monsey Provisions", quote: "I posted a warehouse job at night and had five strong candidates by the morning. No more sorting through piles of resumes." },
  { name: "Rachel Stern", role: "Principal, Lakewood Learning Academy", quote: "The candidates actually lived nearby and matched our schedule. That alone saved us hours of calls." },
  { name: "Michael Chen", role: "CTO, Northline Software", quote: "The match scores are honest. We interviewed fewer people and hired faster than with any job board we used before." },
  { name: "Leah Goldberg", role: "Operations Lead, Williamsburg Works", quote: "Contacting the top matches directly made all the difference. Our project manager started within ten days." },
  { name: "David Rosen", role: "Partner, Havenbridge Capital", quote: "Clean, simple and local. JobsAnytime understands the tristate market better than the big national sites." },
];

const countBy = (key: "category" | "city", value: string) =>
  jobs.filter((j) => j[key] === value).length;

function Home() {
  const featured = [...jobs].sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, 8);

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative overflow-hidden bg-hero px-4 pt-12 sm:px-6 lg:pt-16">
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="pb-8 lg:pb-20">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-semibold tracking-[0.2em] text-ink">
              <Sparkles className="size-3.5 text-primary" aria-hidden />
              SMARTER JOB SEARCH · NY & NJ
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
            <div className="absolute left-0 top-1/2 rounded-xl border border-border bg-surface p-3 shadow-card-hover">
              <p className="text-xs font-semibold text-ink">12,000+ job seekers</p>
              <div className="mt-2 flex -space-x-2">
                {["SL", "MK", "RB", "AD"].map((i) => (
                  <span
                    key={i}
                    className="flex size-8 items-center justify-center rounded-full border-2 border-surface bg-ink text-[10px] font-semibold text-ink-foreground"
                  >
                    {i}
                  </span>
                ))}
                <span className="flex size-8 items-center justify-center rounded-full border-2 border-surface bg-primary text-sm font-bold text-primary-foreground">
                  +
                </span>
              </div>
            </div>
            <div className="absolute right-0 top-20 flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 shadow-card-hover">
              <span className="flex size-8 items-center justify-center rounded-full bg-match-strong text-match-strong-foreground">
                <BadgeCheck className="size-4" aria-hidden />
              </span>
              <div>
                <p className="text-xs font-semibold text-ink">Strong Match</p>
                <p className="nums text-xs text-muted-foreground">94% fit · Lakewood</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Signal strip */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto grid max-w-7xl divide-border px-4 sm:grid-cols-4 sm:divide-x sm:px-6">
          {[
            { k: "job_seekers", v: "12,000+", d: "active profiles" },
            { k: "new_jobs", v: "Daily", d: "fresh roles posted" },
            { k: "coverage", v: "NY · NJ", d: "tristate focused" },
            { k: "avg_match_time", v: "< 60s", d: "from post to shortlist" },
          ].map((s) => (
            <div key={s.k} className="py-6 sm:px-6 sm:first:pl-0">
              <p className="font-mono text-[11px] text-muted-foreground">{s.k}</p>
              <p className="nums mt-1 text-2xl font-bold text-ink">{s.v}</p>
              <p className="text-sm text-muted-foreground">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured jobs */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[2rem] font-bold leading-tight text-ink sm:text-[2.5rem]">
              Featured jobs
            </h2>
            <p className="mt-2 text-muted-foreground">Hand-picked roles hiring this week across NY & NJ.</p>
          </div>
          <Link
            to="/jobs"
            className="group inline-flex items-center gap-2 rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:border-primary hover:text-primary"
          >
            View all jobs
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {featured.slice(0, 8).map((job) => {
            const company = companyById(job.company_id);
            return (
              <Link
                key={job.id}
                to="/jobs/$slug"
                params={{ slug: job.slug }}
                className="group relative flex flex-col rounded-2xl border border-border bg-surface p-5 transition-all hover:-translate-y-1 hover:border-primary/30 hover:shadow-card-hover"
              >
                <div className="flex items-center gap-3">
                  <CompanyLogo id={job.company_id} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{company?.name}</p>
                    <p className="text-xs text-muted-foreground">{job.city}, {job.state}</p>
                  </div>
                  {job.featured ? (
                    <Star className="size-4 shrink-0 fill-featured text-featured" aria-label="Featured" />
                  ) : null}
                </div>
                <h3 className="mt-4 line-clamp-2 min-h-12 text-base font-semibold leading-snug text-ink group-hover:text-primary">
                  {job.title}
                </h3>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium">
                  <span className="rounded-md bg-background px-2 py-1 text-foreground">{jobTypeLabels[job.job_type]}</span>
                  <span className="rounded-md bg-background px-2 py-1 text-foreground">{workModeLabels[job.work_mode]}</span>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-dashed border-border pt-4">
                  <p className="nums text-sm font-bold text-ink">{formatSalary(job)}</p>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">
                    Apply <ArrowUpRight className="size-3.5" aria-hidden />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* How it works — match engine */}
      <section className="relative overflow-hidden bg-ink px-4 py-20 text-ink-foreground sm:px-6 sm:py-28">
        <div className="absolute inset-0 bg-grid" aria-hidden />
        <div className="absolute left-1/2 top-1/2 size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/25 blur-[120px]" aria-hidden />
        <div className="relative mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <SectionTag dark>02 · The match engine</SectionTag>
            <h2 className="mt-4 text-[2rem] font-bold leading-tight text-ink-foreground sm:text-[2.5rem]">
              One engine. Two sides. Every match explained.
            </h2>
            <p className="mt-4 text-ink-foreground/65">
              Our AI reads skills, pay, commute and schedule on both sides, then scores the fit and
              tells you why.
            </p>
          </div>

          <div className="mt-14 grid items-center gap-6 lg:grid-cols-[1fr_auto_1fr]">
            <Track title="For job seekers" steps={seekerSteps} />
            <div className="mx-auto flex flex-col items-center gap-3 py-4">
              <div className="flex size-24 items-center justify-center rounded-full border border-primary/50 bg-ink glow-primary">
                <Cpu className="size-9 text-accent-cyan" aria-hidden />
              </div>
              <span className="font-mono text-[11px] text-ink-foreground/55">scoring · 38 signals</span>
            </div>
            <Track title="For employers" steps={employerSteps} />
          </div>
        </div>
      </section>

      {/* Browse */}
      <section className="bg-surface px-4 py-20 sm:px-6 sm:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <h2 className="text-[2rem] font-bold leading-tight text-ink sm:text-[2.5rem]">
              Browse by category
            </h2>
            <p className="mt-2 text-muted-foreground">Pick a field and see every open role in it.</p>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">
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

          <div className="mt-24 text-center">
            <h2 className="text-[2rem] font-bold leading-tight text-ink sm:text-[2.5rem]">
              Browse by location
            </h2>
            <p className="mt-2 text-muted-foreground">Local jobs close to home, across the tristate area.</p>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">
            {locations.map((l, i) => (
              <Link
                key={l.name}
                to="/jobs"
                className={`group flex items-center justify-between gap-3 rounded-2xl border p-5 transition-all hover:-translate-y-1 hover:shadow-card-hover ${
                  i === 0
                    ? "col-span-2 row-span-2 flex-col items-start justify-end border-ink bg-ink md:col-span-1"
                    : "border-border bg-background hover:border-primary/30 hover:bg-surface"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={`flex size-10 items-center justify-center rounded-xl ${i === 0 ? "bg-ink-foreground/10 text-accent-cyan" : "bg-surface text-primary"}`}>
                    <MapPin className="size-5" aria-hidden />
                  </span>
                  <div>
                    <p className={`font-semibold ${i === 0 ? "text-xl text-ink-foreground" : "text-ink"}`}>{l.name}</p>
                    <p className={`text-xs ${i === 0 ? "text-ink-foreground/60" : "text-muted-foreground"}`}>{l.state}</p>
                  </div>
                </div>
                <span className={`nums rounded-full px-3 py-1 text-xs font-semibold ${i === 0 ? "mt-6 bg-primary text-primary-foreground" : "bg-surface text-ink"}`}>
                  {countBy("city", l.name)} jobs
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="overflow-hidden py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6">
          <h2 className="text-[2rem] font-bold leading-tight text-ink sm:text-[2.5rem]">What Employers Say</h2>
          <p className="mt-2 text-muted-foreground">Hiring teams across the tristate area, in their own words.</p>
        </div>
        <div className="group relative mt-12 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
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
      <section className="bg-hero px-4 py-16 sm:px-6 sm:py-24">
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
                <p className="truncate text-sm font-semibold">JobsAnytime NY/NJ</p>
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
      <section className="px-4 py-20 sm:px-6 sm:py-28">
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
                { i: "SL", n: "Sarah L.", r: "6 yrs retail · 12 min away", s: 94 },
                { i: "MK", n: "Moshe K.", r: "Furniture sales · Lakewood", s: 88 },
                { i: "RB", n: "Rachel B.", r: "Showroom lead · bilingual", s: 81 },
              ].map((c) => (
                <div key={c.n} className="flex items-center gap-3 rounded-xl px-2 py-3 odd:bg-ink-foreground/[0.03]">
                  <span className="flex size-10 items-center justify-center rounded-full bg-ink-foreground/10 text-xs font-semibold">
                    {c.i}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{c.n}</p>
                    <p className="truncate text-xs text-ink-foreground/55">{c.r}</p>
                  </div>
                  <div className="w-24">
                    <p className="nums text-right font-mono text-sm font-medium text-accent-cyan">{c.s}%</p>
                    <span className="mt-1 block h-1 rounded-full bg-ink-foreground/10">
                      <span className="block h-full rounded-full bg-accent-cyan" style={{ width: `${c.s}%` }} />
                    </span>
                  </div>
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

type Step = { icon: typeof Sparkles; t: string; d: string };

const seekerSteps: Step[] = [
  { icon: UserPlus, t: "Create profile", d: "Skills, pay and commute in 2 minutes." },
  { icon: ScanSearch, t: "Get matched", d: "AI scores every new job against you." },
  { icon: Send, t: "Apply in one tap", d: "Your profile goes straight to the employer." },
];
const employerSteps: Step[] = [
  { icon: Briefcase, t: "Post a job", d: "Describe the role in plain words." },
  { icon: Sparkles, t: "AI finds candidates", d: "Ranked by real fit, with reasons." },
  { icon: MessageCircle, t: "Contact the best matches", d: "Message top picks instantly." },
];

function Track({ title, steps }: { title: string; steps: Step[] }) {
  return (
    <div className="rounded-2xl border border-ink-foreground/10 bg-ink-foreground/[0.03] p-6 backdrop-blur sm:p-8">
      <p className="text-lg font-semibold text-ink-foreground">{title}</p>
      <ol className="relative mt-6 space-y-6 before:absolute before:bottom-5 before:left-5 before:top-5 before:w-px before:bg-ink-foreground/15">
        {steps.map((s, i) => (
          <li key={s.t} className="relative flex gap-4">
            <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl border border-ink-foreground/15 bg-ink">
              <s.icon className="size-5 text-accent-cyan" aria-hidden />
            </span>
            <div>
              <p className="font-semibold">
                <span className="nums mr-2 font-mono text-xs text-ink-foreground/45">0{i + 1}</span>
                {s.t}
              </p>
              <p className="text-sm text-ink-foreground/60">{s.d}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

const logoStyles = [
  "bg-primary text-primary-foreground",
  "bg-ink text-accent-cyan",
  "bg-featured text-ink",
  "bg-match-strong text-match-strong-foreground",
  "bg-match-potential text-match-potential-foreground",
  "bg-match-good text-match-good-foreground",
];

function CompanyLogo({ id }: { id: string }) {
  const n = (parseInt(id.replace(/\D/g, ""), 10) || 1) % logoStyles.length;
  const shapes = [
    <path key="0" d="M12 3 21 20H3z" />,
    <><circle key="a" cx="9" cy="12" r="6" /><circle key="b" cx="15" cy="12" r="6" opacity=".55" /></>,
    <path key="2" d="M4 4h7v7H4zM13 13h7v7h-7zM13 4l7 7h-7zM4 20l7-7v7z" />,
    <path key="3" d="M12 2c3 4 7 5 7 10a7 7 0 0 1-14 0c0-5 4-6 7-10z" />,
    <path key="4" d="M3 12a9 9 0 0 1 18 0h-6a3 3 0 0 0-6 0z M9 15h6v6H9z" />,
    <path key="5" d="M12 2 22 8v8l-10 6L2 16V8z" />,
  ];
  return (
    <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${logoStyles[n]}`} aria-hidden>
      <svg viewBox="0 0 24 24" className="size-5 fill-current">{shapes[n]}</svg>
    </span>
  );
}
