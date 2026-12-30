import { CrumbSep } from "@/components/app/CrumbSep";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Building2, Globe, MapPin } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { EmptyState } from "@/components/jobsanytime";
import { DbCompanyLogo, PublicJobCard } from "@/components/jobsanytime/PublicJobCard";
import { SampleTag } from "@/components/jobsanytime/SampleTag";
import { JobCardSkeleton } from "@/components/motion/Skeletons";
import { Button } from "@/components/ui/button";
import { findCompanySlugFallback, getCompanyBySlug } from "@/lib/db/companies";
import { listPublicJobs } from "@/lib/db/jobs";
import { canonicalUrl } from "@/config/site";

const companyQuery = (slug: string) => queryOptions({ queryKey: ["public-company", slug], queryFn: () => getCompanyBySlug(slug) });

const companyJobsQuery = (companyId: string) => queryOptions({ queryKey: ["public-jobs", "company", companyId], queryFn: () => listPublicJobs({ companyId }), staleTime: 60_000 });

export const Route = createFileRoute("/companies/$slug")({
  loader: async ({ params, context }) => {
    const c = await context.queryClient.ensureQueryData({ ...companyQuery(params.slug), revalidateIfStale: true });
    if (!c) {
      const other = await findCompanySlugFallback(params.slug).catch(() => null);
      if (other && other !== params.slug) throw redirect({ to: "/companies/$slug", params: { slug: other }, statusCode: 301 });
      throw notFound();
    }
    // QA Dec 30: load the job list on the server too, so the page (and Google / link previews) never shows "0 open jobs" while loading.
    await context.queryClient.prefetchQuery(companyJobsQuery(c.id));
    return { name: c.name, about: (c.about ?? `Open jobs at ${c.name} on JobsAnytime.`).slice(0, 160) };
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return { meta: [{ title: "Company unavailable — JobsAnytime" }, { name: "robots", content: "noindex" }] };
    const title = `Jobs at ${loaderData.name} — JobsAnytime`;
    return {
      meta: [
        { title },
        { name: "description", content: loaderData.about },
        { property: "og:title", content: title },
        { property: "og:description", content: loaderData.about },
        { property: "og:type", content: "profile" },
        { property: "og:url", content: canonicalUrl(`/companies/${params.slug}`) },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: canonicalUrl(`/companies/${params.slug}`) }],
    };
  },
  notFoundComponent: CompanyNotFound,
  errorComponent: CompanyNotFound,
  component: CompanyDetail,
});

function CompanyNotFound() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-ink">We couldn't find that company</h1>
        <Button asChild className="mt-6"><Link to="/jobs">Browse open jobs</Link></Button>
      </div>
    </PublicLayout>
  );
}

function CompanyDetail() {
  const { slug } = Route.useParams();
  const { data: company } = useSuspenseQuery(companyQuery(slug));
  const jobs = useQuery({ ...companyJobsQuery(company?.id ?? ""), enabled: !!company });
  if (!company) return <CompanyNotFound />;
  const list = jobs.data?.rows ?? [];
  const total = jobs.data?.total ?? 0;
  const place = [company.city, company.state].filter(Boolean).join(", ");
  const facts = [
    { icon: Building2, label: "Type", value: company.account_type === "agency" ? "Recruiting agency" : "Company" },
    ...(place ? [{ icon: MapPin, label: "Location", value: place }] : []),
    ...(company.website ? [{ icon: Globe, label: "Website", value: company.website }] : []),
  ];

  return (
    <PublicLayout>
      <section className="relative overflow-hidden border-b border-border bg-hero">
        <div className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Link to="/jobs" className="hover:text-primary">Jobs</Link>
            <CrumbSep />
            <span className="font-medium text-ink">{company.name}</span>
          </nav>
          <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-5">
              <DbCompanyLogo name={company.name} url={company.logo_url} size="xl" className="shadow-card-hover" />
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[2rem] font-bold leading-tight text-ink">{company.name}</h1>
                {company.is_demo ? <SampleTag /> : null}
              </div>
            </div>
            <Button asChild size="lg" className="bg-primary text-primary-foreground hover:bg-primary-hover">
              <a href="#open-jobs"><span className="nums">{jobs.data ? `See ${total} open ${total === 1 ? "job" : "jobs"}` : "See open jobs"}</span></a>
            </Button>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-10">
          {company.about ? (
            <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
              <h2 className="text-xl font-semibold text-ink">About {company.name}</h2>
              <p className="mt-4 whitespace-pre-line leading-relaxed text-foreground">{company.about}</p>
            </section>
          ) : null}
          <section id="open-jobs" className="scroll-mt-24">
            <h2 className="text-xl font-semibold text-ink">Open jobs {jobs.data ? <span className="nums text-muted-foreground">({total})</span> : null}</h2>
            {jobs.isLoading ? (
              <div className="mt-4 space-y-3">{[0, 1].map((i) => <JobCardSkeleton key={i} />)}</div>
            ) : list.length ? (
              <div className="mt-4 space-y-3">{list.map((job, i) => <PublicJobCard key={job.id} job={job} index={i} />)}</div>
            ) : (
              <EmptyState className="mt-4" title="No open jobs right now" description="Check back soon for new positions." />
            )}
          </section>
        </div>

        <aside className="h-fit rounded-2xl border border-border bg-surface p-6 lg:sticky lg:top-24">
          <h2 className="font-semibold text-ink">Company facts</h2>
          <dl className="mt-4 space-y-4">
            {facts.map((f) => (
              <div key={f.label} className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background text-primary"><f.icon className="size-4" aria-hidden /></span>
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{f.label}</dt>
                  <dd className="truncate text-sm font-medium text-ink">{f.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </PublicLayout>
  );
}
