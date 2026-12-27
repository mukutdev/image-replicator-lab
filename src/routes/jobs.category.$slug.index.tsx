import { createFileRoute, notFound } from "@tanstack/react-router";
import { CategoryJobs } from "@/components/jobsanytime";
import { categoriesQuery, categoryIcon } from "@/config/categories";
import { noindexWhenEmpty, seoPageQuery, seoPageHead, categorySeoDefaults } from "@/lib/seo-pages";
import { publicJobsQuery } from "@/lib/public-queries";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";

export const Route = createFileRoute("/jobs/category/$slug/")({
  loader: async ({ params, context }) => {
    const tree = await context.queryClient.ensureQueryData(categoriesQuery());
    const row = tree.find(c => c.slug === params.slug);
    if (!row) throw notFound();
    const category = { ...row, id: row.slug, icon: row.icon, sortOrder: row.sort_order, active: true, subcategories: row.subcategories.map(s => ({ ...s, id: `${row.slug}_${s.slug}` })) };

    const [seo, jobs] = await Promise.all([
      context.queryClient.ensureQueryData(seoPageQuery(`category:${params.slug}`)),
      context.queryClient.ensureQueryData(publicJobsQuery({ category: params.slug })),
    ]);
    return { category, seo, empty: jobs.total === 0 };
  },
  head: ({ loaderData, params }) => loaderData
    ? noindexWhenEmpty(seoPageHead(loaderData.seo, categorySeoDefaults(loaderData.category.name), `/jobs/category/${params.slug}`), loaderData.empty)
    : { meta: [{ title: "Category not found — JobsAnytime" }, { name: "robots", content: "noindex" }] },
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  component: Page,
});
function Page() {
  const data = Route.useLoaderData();
  const category = { ...data.category, icon: categoryIcon(data.category.icon) };
  return <CategoryJobs category={category}  />;
}
