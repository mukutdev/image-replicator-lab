import type { ReactNode } from "react";
import { categoryLabel, categoryName } from "@/config/categories";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  Bookmark,
  Briefcase,
  Check,
  ChevronRight,
  Clock,
  MapPin,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import { useState } from "react";
import { CompanyLogo, JobCard } from "@/components/jobsanytime";
import { ApplyDialog } from "@/components/jobsanytime/ApplyDialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  companyById,
  formatPostedAt,
  formatSalary,
  jobBySlug,
  jobs,
  jobTypeLabels,
  workModeLabels,
} from "@/mocks";

export const Route = createFileRoute("/jobs/$slug")({
  loader: ({ params }) => {
    const job = jobBySlug(params.slug);
    if (!job) throw notFound();
    return { job };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Job unavailable — JobsAnytime" }, { name: "robots", content: "noindex" }] };
    }
    const { job } = loaderData;
    const title = `${job.title} in ${job.city}, ${job.state} — JobsAnytime`;
    return {
      meta: [
        { title },
        { name: "description", content: job.description },
        { property: "og:title", content: title },
        { property: "og:description", content: job.description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  notFoundComponent: JobNotFound,
  component: JobDetail,
});

function JobNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-bold text-ink">This job is no longer available</h1>
      <p className="mt-2 text-muted-foreground">It may have been filled or removed by the employer.</p>
      <Button asChild className="mt-6 bg-primary text-primary-foreground hover:bg-primary-hover">
        <Link to="/jobs">Browse open jobs</Link>
      </Button>
    </div>
  );
}

const matchReasons = ["3 years retail experience", "Lives 5 miles away", "Salary expectation fits"];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border pt-8 first:border-0 first:pt-0">
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i} className="flex gap-3 text-foreground">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
          {i}
        </li>
      ))}
    </ul>
  );
}

function JobDetail() {
  const { job } = Route.useLoaderData();
  const company = companyById(job.company_id);
  const [saved, setSaved] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);
  const [applied, setApplied] = useState(false);
  const [copied, setCopied] = useState(false);
  const similar = jobs
    .filter((j) => j.id !== job.id)
    .sort((a, b) => Number(b.category === job.category) - Number(a.category === job.category))
    .slice(0, 3);

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        <Link to="/jobs" className="hover:text-primary">
          Jobs
        </Link>
        <ChevronRight className="size-4" aria-hidden />
        <Link to="/jobs/category/$slug" params={{ slug: job.category }} className="hover:text-primary">
          {categoryLabel(job.category, job.subcategory)}
        </Link>
        <ChevronRight className="size-4" aria-hidden />
        <span className="truncate font-medium text-ink">{job.title}</span>
      </nav>

      {/* Header card */}
      <header className="mt-6 rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex gap-4 sm:gap-5">
            <CompanyLogo id={job.company_id} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {company ? (
                  <Link
                    to="/companies/$slug"
                    params={{ slug: company.slug }}
                    className="font-medium text-muted-foreground hover:text-primary"
                  >
                    {company.name}
                  </Link>
                ) : null}
                {company?.verified ? <BadgeCheck className="size-4 text-primary" aria-label="Verified employer" /> : null}
              </div>
              <h1 className="mt-1 text-2xl font-bold leading-tight text-ink sm:text-[2rem]">{job.title}</h1>
              <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                <dd className="flex items-center gap-1.5">
                  <MapPin className="size-4" aria-hidden />
                  {job.city}, {job.state} · {workModeLabels[job.work_mode]}
                </dd>
                <dd className="flex items-center gap-1.5">
                  <Briefcase className="size-4" aria-hidden />
                  {jobTypeLabels[job.job_type]}
                </dd>
                <dd className="flex items-center gap-1.5">
                  <Clock className="size-4" aria-hidden />
                  Posted {formatPostedAt(job.posted_at).toLowerCase()}
                </dd>
                <dd className="flex items-center gap-1.5">
                  <Users className="size-4" aria-hidden />
                  <span className="nums">{job.applicant_count}</span> applicants
                </dd>
              </dl>
              <p className="nums mt-4 text-xl font-bold text-ink">{formatSalary(job)}</p>
            </div>
          </div>

          <div className="flex gap-2 lg:shrink-0">
            <Button size="lg" disabled={applied} onClick={() => setApplyOpen(true)} className="h-12 flex-1 bg-primary px-8 text-primary-foreground hover:bg-primary-hover lg:flex-none">
              {applied ? <><Check className="size-4" aria-hidden />Applied</> : "Apply now"}
            </Button>
            <ApplyDialog open={applyOpen} onOpenChange={setApplyOpen} jobTitle={job.title} company={company?.name ?? "the employer"} onApplied={() => setApplied(true)} />
            <Button
              size="lg"
              variant="outline"
              onClick={() => setSaved((v) => !v)}
              aria-pressed={saved}
              className={cn("h-12", saved && "border-primary text-primary")}
            >
              <Bookmark className={cn("size-4", saved && "fill-current")} aria-hidden />
              <span className="hidden sm:inline">{saved ? "Saved" : "Save"}</span>
            </Button>
            <Button size="lg" variant="outline" onClick={share} className="h-12" aria-label="Share job">
              <Share2 className="size-4" aria-hidden />
              <span className="hidden sm:inline">{copied ? "Link copied" : "Share"}</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px] lg:gap-8">
        <div className="space-y-6">
          {/* Match box */}
          <div className="rounded-2xl border border-match-strong-foreground/20 bg-match-strong p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="size-5 text-match-strong-foreground" aria-hidden />
                <p className="font-semibold text-ink">Why you're a fit</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-surface px-3 py-1 text-xs font-semibold text-match-strong-foreground">
                <BadgeCheck className="size-3.5" aria-hidden />
                Strong Match
              </span>
            </div>
            <ul className="mt-4 grid gap-3 sm:grid-cols-3">
              {matchReasons.map((r) => (
                <li key={r} className="flex items-start gap-2 rounded-xl bg-surface p-3 text-sm text-ink">
                  <Check className="mt-0.5 size-4 shrink-0 text-match-strong-foreground" aria-hidden />
                  {r}
                </li>
              ))}
            </ul>
          </div>

          <article className="space-y-8 rounded-2xl border border-border bg-surface p-6 sm:p-8">
            <Section title="About the role">
              <p className="leading-relaxed text-foreground">{job.description}</p>
            </Section>
            <Section title="Responsibilities">
              <BulletList items={job.responsibilities} />
            </Section>
            <Section title="Requirements">
              <BulletList items={job.requirements} />
            </Section>
            <Section title="Benefits">
              <ul className="flex flex-wrap gap-2">
                {job.benefits.map((b) => (
                  <li key={b} className="rounded-full border border-border bg-background px-3 py-1.5 text-sm text-ink">
                    {b}
                  </li>
                ))}
              </ul>
            </Section>
          </article>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:h-fit">
          {company ? (
            <div className="rounded-2xl border border-border bg-surface p-6">
              <div className="flex items-center gap-3">
                <CompanyLogo id={company.id} size="md" />
                <div>
                  <p className="font-semibold text-ink">{company.name}</p>
                  <p className="text-sm text-muted-foreground">{company.industry}</p>
                </div>
              </div>
              <p className="mt-4 line-clamp-4 text-sm leading-relaxed text-foreground">{company.tagline}</p>
              <dl className="mt-4 space-y-2 text-sm text-muted-foreground">
                <dd className="flex items-center gap-2">
                  <MapPin className="size-4" aria-hidden /> {company.location}
                </dd>
                <dd className="flex items-center gap-2">
                  <Users className="size-4" aria-hidden /> {company.size} employees
                </dd>
              </dl>
              <Link
                to="/companies/$slug"
                params={{ slug: company.slug }}
                className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-hover"
              >
                View company <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          ) : null}

          <form
            onSubmit={(e) => e.preventDefault()}
            className="relative overflow-hidden rounded-2xl bg-ink p-6 text-ink-foreground"
          >
            <div className="absolute inset-0 bg-grid" aria-hidden />
            <div className="relative">
              <span className="flex size-10 items-center justify-center rounded-xl bg-ink-foreground/10">
                <Bell className="size-5 text-accent-cyan" aria-hidden />
              </span>
              <p className="mt-4 font-semibold">Get alerts for jobs like this</p>
              <p className="mt-1 text-sm text-ink-foreground/65">
                New {categoryName(job.category).toLowerCase()} roles near {job.city}, sent to WhatsApp or email.
              </p>
              <input
                type="text"
                placeholder="Phone or email"
                aria-label="Phone or email"
                className="mt-4 h-11 w-full rounded-lg border border-ink-foreground/15 bg-ink-foreground/5 px-3 text-sm text-ink-foreground outline-none placeholder:text-ink-foreground/40 focus:border-accent-cyan"
              />
              <Button type="submit" variant="outline" className="mt-3 w-full border-ink-foreground/20 bg-transparent text-ink-foreground hover:bg-ink-foreground/10 hover:text-ink-foreground">
                Create alert
              </Button>
            </div>
          </form>
        </aside>
      </div>

      <section className="mt-16">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold text-ink">Similar jobs</h2>
          <Link to="/jobs" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-hover">
            View all <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div className="mt-6 space-y-3">
          {similar.map((j) => (
            <JobCard key={j.id} job={j} />
          ))}
        </div>
      </section>
    </div>
  );
}
