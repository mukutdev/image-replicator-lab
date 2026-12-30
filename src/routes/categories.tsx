import { jobCount } from "@/lib/audit-behavior";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { pageHead } from "@/lib/seo";
import { useQuery } from "@tanstack/react-query";
import { listLiveFacets } from "@/lib/db/jobs";
import { activeCategories, useCategories } from "@/config/categories";
import { seoPageQuery, seoPageHead, SEO_DEFAULTS } from "@/lib/seo-pages";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";

export const Route = createFileRoute("/categories")({
  loader: async ({ context }) => { await context.queryClient.prefetchQuery({ queryKey: ["public-facets"], queryFn: listLiveFacets }); return context.queryClient.ensureQueryData(seoPageQuery("categories")); },
  head: ({ loaderData }) => seoPageHead(loaderData, SEO_DEFAULTS["categories"] ?? { title: "All job categories", description: "Browse job categories." }, "/categories"),
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  component: CategoriesPage,
});

function CategoriesPage() {
  useCategories();
  const all = activeCategories();
  const facets = useQuery({ queryKey: ["public-facets"], queryFn: listLiveFacets });
  // Aron Dec 27: like the jobs dropdown, hide categories and subcategories with no live jobs (all show while counts load).
  const subCount = (c: string, s: string) => facets.data?.subs[s] ?? facets.data?.subs[`${c}/${s}`] ?? 0;
  const cats = facets.data
    ? all.filter((c) => (facets.data.categories[c.slug] ?? 0) > 0).map((c) => ({ ...c, subcategories: c.subcategories.filter((s) => subCount(c.slug, s.slug) > 0) }))
    : all;
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-ink sm:text-4xl">All categories</h1>
        <p className="mt-2 text-muted-foreground">{cats.length} categories with open jobs. Pick one to see matching jobs.</p>
        <div className="mt-10 columns-1 gap-6 sm:columns-2 lg:columns-3">
          {cats.map((c) => {
            const n = facets.data ? facets.data.categories[c.slug] ?? 0 : undefined;
            return (
              <section key={c.slug} className="mb-6 break-inside-avoid rounded-xl border border-border bg-surface p-5">
                <Link to="/jobs/category/$slug" params={{ slug: c.slug }} className="flex items-center gap-2 font-semibold text-ink hover:text-primary">
                  <c.icon className="size-4 text-primary" aria-hidden /><span className="flex-1">{c.name}</span>
                  <span className="nums text-xs font-normal text-muted-foreground">{jobCount(n)}</span>
                </Link>
                <ul className={c.subcategories.length ? "mt-3 space-y-1.5" : "hidden"}>
                  {c.subcategories.map((s) => {
                    const k = subCount(c.slug, s.slug);
                    return (
                      <li key={s.slug}>
                        <Link to="/jobs/category/$slug/$sub" params={{ slug: c.slug, sub: s.slug }} className="flex justify-between gap-2 text-sm text-foreground hover:text-primary">
                          <span>{s.name}</span>{k ? <span className="nums text-xs text-muted-foreground">{k}</span> : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </PublicLayout>
  );
}
