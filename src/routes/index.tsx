import { createFileRoute, Link } from "@tanstack/react-router";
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
  Truck,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { JobCard } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { jobs } from "@/mocks";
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
  "Brooklyn",
  "Lakewood",
  "Monsey",
  "Monroe",
  "Passaic",
  "Manhattan",
  "Williamsburg",
];

const countBy = (key: "category" | "city", value: string) =>
  jobs.filter((j) => j[key] === value).length;

function Home() {
  const featured = [...jobs].sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, 6);

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative overflow-hidden bg-hero px-4 pt-12 sm:px-6 lg:pt-16">
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="pb-8 lg:pb-20">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-semibold tracking-[0.2em] text-ink">
              <Sparkles className="size-3.5 text-primary" aria-hidden />
              AI HIRING · NY / NJ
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

      {/* Stats */}
      <section className="border-y border-border bg-background">
        <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 text-center sm:grid-cols-3 sm:px-6">
          {[
            { icon: Users, value: "12,000+", label: "job seekers" },
            { icon: Zap, value: "New", label: "jobs posted daily" },
            { icon: MapPin, value: "Tristate", label: "area focused" },
          ].map((s) => (
            <div key={s.label} className="flex items-center justify-center gap-3">
              <s.icon className="size-5 text-primary" aria-hidden />
              <p className="text-base">
                <span className="nums font-bold text-ink">{s.value}</span>{" "}
                <span className="text-muted-foreground">{s.label}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured jobs */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-primary">Featured</p>
            <h2 className="mt-1 text-2xl font-bold text-ink">Jobs hiring right now</h2>
          </div>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-hover"
          >
            View all jobs <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {featured.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-surface px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-2xl font-bold text-ink">How it works</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {[
              {
                title: "For job seekers",
                steps: [
                  { icon: UserPlus, t: "Create profile", d: "Tell us your skills and what you want." },
                  { icon: Sparkles, t: "Get matched", d: "AI surfaces jobs that truly fit you." },
                  { icon: Send, t: "Apply in one tap", d: "Your profile goes straight to the employer." },
                ],
              },
              {
                title: "For employers",
                steps: [
                  { icon: Briefcase, t: "Post a job", d: "Describe the role in a few minutes." },
                  { icon: Sparkles, t: "AI finds candidates", d: "We rank seekers by real fit." },
                  { icon: MessageCircle, t: "Contact the best matches", d: "Reach out and hire faster." },
                ],
              },
            ].map((col) => (
              <div key={col.title} className="rounded-xl border border-border p-6 sm:p-8">
                <h3 className="text-xl font-semibold text-ink">{col.title}</h3>
                <ol className="mt-6 space-y-6">
                  {col.steps.map((s, i) => (
                    <li key={s.t} className="flex gap-4">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-match-strong text-match-strong-foreground">
                        <s.icon className="size-5" aria-hidden />
                      </span>
                      <div>
                        <p className="font-semibold text-ink">
                          <span className="nums text-muted-foreground">{i + 1}.</span> {s.t}
                        </p>
                        <p className="text-sm text-muted-foreground">{s.d}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WhatsApp */}
      <section className="bg-hero px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
          <div>
            <p className="text-sm font-semibold text-primary">WhatsApp alerts</p>
            <h2 className="mt-1 text-2xl font-bold text-ink sm:text-[2rem] sm:leading-tight">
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

      {/* Browse */}
      <section className="bg-surface px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-7xl">
          <h2 className="text-2xl font-bold text-ink">Browse by category</h2>
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {categories.map((c) => (
              <Link
                key={c.name}
                to="/jobs"
                className="flex items-center gap-3 rounded-xl border border-border p-4 transition-shadow hover:shadow-card-hover sm:p-6"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-background text-primary">
                  <c.icon className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{c.name}</p>
                  <p className="nums text-sm text-muted-foreground">
                    {countBy("category", c.name)} jobs
                  </p>
                </div>
              </Link>
            ))}
          </div>

          <h2 className="mt-16 text-2xl font-bold text-ink">Browse by location</h2>
          <div className="mt-8 flex flex-wrap gap-3">
            {locations.map((l) => (
              <Link
                key={l}
                to="/jobs"
                className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm transition-colors hover:border-primary hover:text-primary"
              >
                <MapPin className="size-4" aria-hidden />
                <span className="font-medium">{l}</span>
                <span className="nums text-muted-foreground">{countBy("city", l)}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Employer CTA */}
      <section className="px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 rounded-xl bg-ink p-8 sm:flex-row sm:items-center sm:justify-between sm:p-12">
          <div>
            <h2 className="text-2xl font-bold text-ink-foreground sm:text-[2rem]">
              We find candidates for you.
            </h2>
            <p className="mt-2 text-ink-foreground/75">
              Post once. Our AI ranks the best local talent and hands you a shortlist.
            </p>
          </div>
          <Button
            asChild
            size="lg"
            className="bg-primary text-primary-foreground hover:bg-primary-hover"
          >
            <Link to="/employer/jobs/new">Post a Job</Link>
          </Button>
        </div>
      </section>
    </PublicLayout>
  );
}
