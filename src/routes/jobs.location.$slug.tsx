import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { EmptyState } from "@/components/jobsanytime";
import { PublicJobCard } from "@/components/jobsanytime/PublicJobCard";
import { JobCardSkeleton } from "@/components/motion/Skeletons";
import { listPublicJobs } from "@/lib/db/jobs";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { markets } from "@/mocks/markets";

export const Route = createFileRoute("/jobs/location/$slug")({
  loader: ({ params }) => {
    const market = markets.find((m) => m.slug === params.slug);
    if (!market) throw notFound();
    return { market };
  },
  head: ({ loaderData }) =>
    loaderData
      ? pageHead(`Jobs in ${loaderData.market.name}`, `Open local jobs in the ${loaderData.market.name} community on JobsAnytime.`)
      : { meta: [{ title: "Location not found — JobsAnytime" }, { name: "robots", content: "noindex" }] },
  notFoundComponent: MarketNotFound,
  component: MarketJobs,
});

function MarketNotFound() {
  return <div className="mx-auto max-w-3xl px-4 py-16 text-center"><p className="text-ink">We couldn't find that location.</p><Button asChild variant="outline" className="mt-4"><Link to="/locations">See all locations</Link></Button></div>;
}

function MarketJobs() {
  const { market } = Route.useLoaderData();
  const q = useQuery({ queryKey: ["public-jobs", "market", market.slug], queryFn: () => listPublicJobs({ markets: [market.slug] }) });
  const list = q.data?.rows ?? [];
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link to="/locations" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" />All locations</Link>
      <h1 className="mt-3 text-3xl font-bold text-ink">Jobs in {market.name}</h1>
      <p className="nums mt-1 text-muted-foreground">{q.isLoading ? "…" : q.data?.total ?? 0} open jobs</p>
      <div className="mt-8">
        {q.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <JobCardSkeleton key={i} />)}</div>
        ) : list.length ? (
          <div className="grid gap-4 md:grid-cols-2">{list.map((j, i) => <PublicJobCard key={j.id} job={j} index={i} />)}</div>
        ) : (
          <EmptyState title="No jobs here yet" description="New jobs in this community will show up here. Try a nearby location." />
        )}
      </div>
    </div>
  );
}
