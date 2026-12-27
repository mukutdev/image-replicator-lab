import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { EmptyState } from "@/components/jobsanytime";
import { PublicJobCard } from "@/components/jobsanytime/PublicJobCard";
import { JobCardSkeleton } from "@/components/motion/Skeletons";
import { listPublicJobs } from "@/lib/db/jobs";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { markets } from "@/mocks/markets";
import { marketsCovered } from "@/lib/area-groups";
import { publicJobsQuery } from "@/lib/public-queries";
import { noindexWhenEmpty, seoPageQuery, seoPageHead, locationSeoDefaults } from "@/lib/seo-pages";
import { PublicRouteError } from "@/components/jobsanytime/PublicRouteStates";

export const Route = createFileRoute("/jobs/location/$slug")({
  loader: async ({ params, context }) => {
    const market = markets.find((m) => m.slug === params.slug);
    if (!market) throw notFound();
    const [seo, jobs] = await Promise.all([
      context.queryClient.ensureQueryData(seoPageQuery(`location:${params.slug}`)),
      context.queryClient.ensureQueryData(publicJobsQuery({ markets: marketsCovered(params.slug) })),
    ]);
    return { market, seo, empty: jobs.total === 0 };
  },
  head: ({ loaderData }) =>
    loaderData
      ? noindexWhenEmpty(seoPageHead(loaderData.seo, locationSeoDefaults(loaderData.market.name), `/jobs/location/${loaderData.market.slug}`), loaderData.empty)
      : { meta: [{ title: "Location not found — JobsAnytime" }, { name: "robots", content: "noindex" }] },
  notFoundComponent: MarketNotFound,
  errorComponent: PublicRouteError,
  component: MarketJobs,
});

function MarketNotFound() {
  return <div className="mx-auto max-w-3xl px-4 py-16 text-center"><p className="text-ink">We couldn't find that location.</p><Button asChild variant="outline" className="mt-4"><Link to="/locations">See all locations</Link></Button></div>;
}

function MarketJobs() {
  const { market } = Route.useLoaderData();
  // Brooklyn, NY covers all of Brooklyn (Aron Dec 13 #1); other locations are just themselves.
  const q = useSuspenseQuery(publicJobsQuery({ markets: marketsCovered(market.slug) }));
  const list = q.data?.rows ?? [];
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link to="/locations" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" />All locations</Link>
      <h1 className="mt-3 text-3xl font-bold text-ink">Jobs in {market.name}</h1>
      <p className="nums mt-1 text-muted-foreground">{q.data.total} open {q.data.total === 1 ? "job" : "jobs"}</p>
      <div className="mt-8">
        {list.length ? (
          <div className="grid gap-4 md:grid-cols-2">{list.map((j, i) => <PublicJobCard key={j.id} job={j} index={i} />)}</div>
        ) : (
          <EmptyState title="No jobs here yet" description="New jobs in this community will show up here. Try a nearby location." />
        )}
      </div>
    </div>
  );
}
