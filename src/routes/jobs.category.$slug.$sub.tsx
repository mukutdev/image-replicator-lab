import { createFileRoute, notFound } from "@tanstack/react-router";
import { CategoryJobs } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";
import { categoryBySlug, subBySlug } from "@/config/categories";

export const Route = createFileRoute("/jobs/category/$slug/$sub")({
  loader: ({ params }) => {
    const category = categoryBySlug(params.slug);
    const sub = subBySlug(params.slug, params.sub);
    if (!category || !sub) throw notFound();
    return { slug: category.slug, sub: sub.slug, name: sub.name, cat: category.name };
  },
  head: ({ loaderData }) =>
    loaderData ? pageHead(`${loaderData.name} jobs`, `Open ${loaderData.name.toLowerCase()} jobs in ${loaderData.cat} across Jewish communities nationwide.`) : { meta: [{ title: "Category not found — JobsAnytime" }, { name: "robots", content: "noindex" }] },
  component: Page,
});

function Page() {
  const { slug, sub } = Route.useLoaderData();
  return <CategoryJobs category={categoryBySlug(slug)!} sub={subBySlug(slug, sub)} />;
}
