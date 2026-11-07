import { createFileRoute } from "@tanstack/react-router";
import { CategoryJobs } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";
import { categoryBySlug, subBySlug, useCategories } from "@/config/categories";

export const Route = createFileRoute("/jobs/category/$slug/$sub")({
  loader: ({ params }) => {
    const category = categoryBySlug(params.slug);
    const sub = subBySlug(params.slug, params.sub);
    return { slug: params.slug, sub: params.sub, name: sub?.name ?? params.sub, cat: category?.name ?? params.slug };
  },
  head: ({ loaderData }) =>
    loaderData ? pageHead(`${loaderData.name} jobs`, `Open ${loaderData.name.toLowerCase()} jobs in ${loaderData.cat} across Jewish communities nationwide.`) : { meta: [{ title: "Category not found — JobsAnytime" }, { name: "robots", content: "noindex" }] },
  component: Page,
});

function Page() {
  useCategories();
  const { slug, sub } = Route.useLoaderData();
  const category = categoryBySlug(slug);
  if (!category) return <p className="p-8 text-muted-foreground">This category is unavailable.</p>;
  return <CategoryJobs category={category} sub={subBySlug(slug, sub)} />;
}
