import { jobCount } from "@/lib/audit-behavior";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { pageHead } from "@/lib/seo";
import { marketsByState } from "@/mocks/markets";
import { marketsCovered } from "@/lib/area-groups";

import { useQuery } from "@tanstack/react-query";
import { listLiveFacets } from "@/lib/db/jobs";
import { seoPageQuery, seoPageHead, SEO_DEFAULTS } from "@/lib/seo-pages";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";

export const Route = createFileRoute("/locations")({
  loader: ({ context }) => context.queryClient.ensureQueryData(seoPageQuery("locations")),
  head: ({ loaderData }) => seoPageHead(loaderData, SEO_DEFAULTS["locations"] ?? { title: "Job locations", description: "Find local jobs near you." }, "/locations"),
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  component: LocationsPage,
});

function LocationsPage() {
  const facets = useQuery({ queryKey: ["public-facets"], queryFn: listLiveFacets });
  // Brooklyn, NY counts every Brooklyn neighborhood (Aron Dec 13 #1); each neighborhood keeps its own count.
  const count = (slug: string) => facets.data ? marketsCovered(slug).reduce((n, m) => n + (facets.data.markets[m] ?? 0), 0) : undefined;
  const groups = marketsByState().map(g => ({ ...g, markets: facets.data ? g.markets.filter(m => (count(m.slug) ?? 0) > 0) : g.markets })).filter(g => g.markets.length);
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-ink sm:text-4xl">All locations</h1>
        <p className="mt-2 text-muted-foreground">Serving Jewish communities across America. Active in NY &amp; NJ communities now, expanding.</p>
        <div className="mt-10 columns-1 gap-6 sm:columns-2 lg:columns-3">
          {groups.map((g) => (
            <section key={g.state} className="mb-6 break-inside-avoid rounded-xl border border-border bg-surface p-5">
              <h2 className="flex items-center gap-2 font-semibold text-ink"><MapPin className="size-4 text-primary" />{g.label}</h2>
              <ul className="mt-3 space-y-1.5">
                {g.markets.map((m) => {
                  const n = count(m.slug);
                  return (
                    <li key={m.slug}>
                      <Link to="/jobs/location/$slug" params={{ slug: m.slug }} className="flex justify-between gap-2 pr-12 text-sm text-foreground hover:text-primary lg:pr-0">
                        <span>{m.name}</span><span className="nums text-xs text-muted-foreground">{n === undefined ? "—" : n ? `${jobCount(n)}` : "No jobs yet"}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}
