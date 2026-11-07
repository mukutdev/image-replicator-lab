import { jobCount } from "@/lib/audit-behavior";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { pageHead } from "@/lib/seo";
import { useQuery } from "@tanstack/react-query";
import { listLiveFacets } from "@/lib/db/jobs";
import { activeCategories, useCategories } from "@/config/categories";

export const Route = createFileRoute("/categories")({
  head: () => pageHead("All job categories", "Browse every JobsAnytime job category and subcategory, from office and retail to Jewish education."),
  component: CategoriesPage,
});

function CategoriesPage() {
  useCategories();
  const cats = activeCategories();
  const facets = useQuery({ queryKey: ["public-facets"], queryFn: listLiveFacets });
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-ink sm:text-4xl">All categories</h1>
        <p className="mt-2 text-muted-foreground">{cats.length} categories. Pick one to see matching jobs.</p>
        <div className="mt-10 columns-1 gap-6 sm:columns-2 lg:columns-3">
          {cats.map((c) => {
            const n = facets.data ? facets.data.categories[c.slug] ?? 0 : undefined;
            return (
              <section key={c.slug} className="mb-6 break-inside-avoid rounded-xl border border-border bg-surface p-5">
                <Link to="/jobs/category/$slug" params={{ slug: c.slug }} className="flex items-center gap-2 font-semibold text-ink hover:text-primary">
                  <c.icon className="size-4 text-primary" aria-hidden /><span className="flex-1">{c.name}</span>
                  <span className="nums text-xs font-normal text-muted-foreground">{jobCount(n)}</span>
                </Link>
                <ul className="mt-3 space-y-1.5">
                  {c.subcategories.map((s) => {
                    const k = facets.data?.subs[s.slug] ?? facets.data?.subs[`${c.slug}/${s.slug}`] ?? 0;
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
