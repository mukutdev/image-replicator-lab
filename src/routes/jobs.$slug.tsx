import { RichDescription } from "@/components/jobsanytime/RichDescription";
import { snippet } from "@/lib/rich-text";
import type { ReactNode } from "react";
import { useState } from "react";
import { categoryLabel, categoryName } from "@/config/categories";
import { createFileRoute, Link, notFound, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Bell, Briefcase, Check, ChevronRight, Clock, Lock, MapPin, Share2 } from "lucide-react";
import { ApplyDialog } from "@/components/jobsanytime/ApplyDialog";
import { DbCompanyLogo, FeaturedBadge, PublicJobCard } from "@/components/jobsanytime/PublicJobCard";
import { SampleTag } from "@/components/jobsanytime/SampleTag";
import { Button } from "@/components/ui/button";
import { getPublicJobBySlug, listPublicJobs } from "@/lib/db/jobs";
import { hasApplied } from "@/lib/db/applications";
import { rememberReturnTo, useSessionInfo } from "@/lib/auth";
import { ARRANGEMENT_LABEL, EMPLOYMENT_LABEL, formatSalary, postedAgo, SAMPLE_CLOSED } from "@/lib/public-jobs";
import { ShareMenu } from "@/components/jobsanytime/ShareMenu";
import { currentOrigin, sharePayload } from "@/lib/share";

const OG_IMAGE = "https://jobsanytime.mukutdev.site/og-image.jpg";
import { publicJobQuery as jobQuery } from "@/lib/public-queries";

export const Route = createFileRoute("/jobs/$slug")({
  loader: async ({ params, context }) => {
    const job = await context.queryClient.ensureQueryData({ ...jobQuery(params.slug), revalidateIfStale: true });
    if (!job) throw notFound();
    return { title: job.title, slug: job.slug, company: job.company?.name ?? null, city: job.city, state: job.state, share: `${job.city}, ${job.state} · ${formatSalary(job) ?? EMPLOYMENT_LABEL[job.employment_type]}`, description: snippet(job.description) };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Job unavailable — JobsAnytime" }, { name: "robots", content: "noindex" }] };
    const title = `${loaderData.title} in ${loaderData.city}, ${loaderData.state} — JobsAnytime`;
    const shareTitle = loaderData.company ? `${loaderData.title} · ${loaderData.company}` : loaderData.title;
    const url = `https://jobsanytime.mukutdev.site/jobs/${loaderData.slug}`;
    return {
      meta: [
        { title },
        { name: "description", content: loaderData.description },
        { property: "og:title", content: shareTitle },
        { property: "og:description", content: loaderData.share },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { property: "og:image", content: OG_IMAGE },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: shareTitle },
        { name: "twitter:description", content: loaderData.share },
        { name: "twitter:image", content: OG_IMAGE },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  notFoundComponent: JobNotFound,
  errorComponent: JobNotFound,
  component: JobDetail,
});

function JobNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-bold text-ink">This job is no longer available</h1>
      <p className="mt-2 text-muted-foreground">It may have been filled or removed by the employer.</p>
      <Button asChild className="mt-6 bg-primary text-primary-foreground hover:bg-primary-hover"><Link to="/jobs">Browse open jobs</Link></Button>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border pt-8 first:border-0 first:pt-0">
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function JobDetail() {
  const { slug } = Route.useParams();
  const { data: job } = useSuspenseQuery(jobQuery(slug));
  const { data: session } = useSessionInfo();
  const navigate = useNavigate();
  const { href } = useLocation();
  const [applyOpen, setApplyOpen] = useState(false);
  const applied = useQuery({ queryKey: ["candidate", "applied", job?.id], queryFn: () => hasApplied(job!.id), enabled: !!job && !!session });
  const [justApplied, setJustApplied] = useState(false);
  const similar = useQuery({
    queryKey: ["public-jobs", "similar", job?.id],
    queryFn: () => listPublicJobs({ category: job!.category_slug, excludeId: job!.id, pageSize: 3 }),
    enabled: !!job,
  });
  if (!job) return <JobNotFound />;
  const company = job.company;
  const salary = formatSalary(job);
  const isApplied = justApplied || !!applied.data;

  const share = sharePayload(job, company?.name ?? "JobsAnytime", currentOrigin());
  const onApply = () => {
    if (!session) {
      rememberReturnTo(href);
      void navigate({ to: "/login", search: { redirect: href } });
      return;
    }
    setApplyOpen(true);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        <Link to="/jobs" className="hover:text-primary">Jobs</Link>
        <ChevronRight className="size-4" aria-hidden />
        <Link to="/jobs/category/$slug" params={{ slug: job.category_slug }} className="hover:text-primary">{categoryLabel(job.category_slug, job.subcategory_slug ?? undefined)}</Link>
        <ChevronRight className="size-4" aria-hidden />
        <span className="truncate font-medium text-ink">{job.title}</span>
      </nav>

      <header className="mt-6 rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex gap-4 sm:gap-5">
            <DbCompanyLogo name={company?.name ?? "?"} url={company?.logo_url} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {company ? <Link to="/companies/$slug" params={{ slug: company.slug }} className="font-medium text-muted-foreground hover:text-primary">{company.name}</Link> : null}
                {job.post_type === "featured" ? <FeaturedBadge /> : null}
                {job.is_demo ? <SampleTag /> : null}
              </div>
              <h1 className="mt-1 text-2xl font-bold leading-tight text-ink sm:text-[2rem]">{job.title}</h1>
              <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                <dd className="flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />{job.city}, {job.state} · {ARRANGEMENT_LABEL[job.work_arrangement]}</dd>
                <dd className="flex items-center gap-1.5"><Briefcase className="size-4" aria-hidden />{EMPLOYMENT_LABEL[job.employment_type]}</dd>
                <dd className="flex items-center gap-1.5"><Clock className="size-4" aria-hidden />{postedAgo(job.published_at)}</dd>
              </dl>
              {salary ? <p className="nums mt-4 text-xl font-bold text-ink">{salary}</p> : null}
            </div>
          </div>

          <div className="flex gap-2 lg:shrink-0">
            {job.is_demo ? (
              <Button disabled variant="outline" className="min-h-12 h-auto flex-1 whitespace-normal px-3 py-2 text-sm text-muted-foreground lg:flex-none"><Lock className="size-4 shrink-0" aria-hidden />{SAMPLE_CLOSED}</Button>
            ) : (
              <Button size="lg" disabled={isApplied} onClick={onApply} className="h-12 flex-1 bg-primary px-8 text-primary-foreground hover:bg-primary-hover lg:flex-none">
                {isApplied ? <><Check className="size-4" aria-hidden />Applied</> : "Apply now"}
              </Button>
            )}
            {!job.is_demo && session ? (
              <ApplyDialog open={applyOpen} onOpenChange={setApplyOpen} jobId={job.id} jobTitle={job.title} company={company?.name ?? "the employer"} onApplied={() => setJustApplied(true)} />
            ) : null}
            <ShareMenu share={share}>
              <Button size="lg" variant="outline" className="h-12" aria-label="Share job">
                <Share2 className="size-4" aria-hidden /><span className="hidden sm:inline">Share</span>
              </Button>
            </ShareMenu>
          </div>
        </div>
      </header>
      {!job.is_demo ? (
        <>
          <div className="h-20 lg:hidden" aria-hidden />
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 p-3 backdrop-blur pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
            <Button size="lg" disabled={isApplied} onClick={onApply} className="h-12 w-full bg-primary text-primary-foreground hover:bg-primary-hover">
              {isApplied ? <><Check className="size-4" aria-hidden />Applied</> : "Apply now"}
            </Button>
          </div>
        </>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px] lg:gap-8">
        <article className="space-y-8 rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <Section title="About the role">
            <RichDescription value={job.description} />
          </Section>
        </article>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:h-fit">
          {company ? (
            <div className="rounded-2xl border border-border bg-surface p-6">
              <div className="flex items-center gap-3">
                <DbCompanyLogo name={company.name} url={company.logo_url} size="md" />
                <p className="font-semibold text-ink">{company.name}</p>
              </div>
              <Link to="/companies/$slug" params={{ slug: company.slug }} className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-hover">
                View company <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          ) : null}

          <form onSubmit={(e) => e.preventDefault()} className="relative overflow-hidden rounded-2xl bg-ink p-6 text-ink-foreground">
            <div className="absolute inset-0 bg-grid" aria-hidden />
            <div className="relative">
              <span className="flex size-10 items-center justify-center rounded-xl bg-ink-foreground/10"><Bell className="size-5 text-accent-cyan" aria-hidden /></span>
              <p className="mt-4 font-semibold">Get alerts for jobs like this</p>
              <p className="mt-1 text-sm text-ink-foreground/65">New {categoryName(job.category_slug).toLowerCase()} roles near {job.city}, sent to WhatsApp or email.</p>
              <input type="text" placeholder="Phone or email" aria-label="Phone or email" className="mt-4 h-11 w-full rounded-lg border border-ink-foreground/15 bg-ink-foreground/5 px-3 text-sm text-ink-foreground outline-none placeholder:text-ink-foreground/40 focus:border-accent-cyan" />
              <Button type="submit" variant="outline" className="mt-3 h-11 w-full border-ink-foreground/20 bg-transparent text-ink-foreground hover:bg-ink-foreground/10 hover:text-ink-foreground">Create alert</Button>
            </div>
          </form>
        </aside>
      </div>

      {similar.data?.rows.length ? (
        <section className="mt-16">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-2xl font-bold text-ink">Similar jobs</h2>
            <Link to="/jobs" search={{ category: job.category_slug }} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-hover">View all <ArrowRight className="size-4" aria-hidden /></Link>
          </div>
          <div className="mt-6 space-y-3">{similar.data.rows.map((j, i) => <PublicJobCard key={j.id} job={j} index={i} />)}</div>
        </section>
      ) : null}
    </div>
  );
}
