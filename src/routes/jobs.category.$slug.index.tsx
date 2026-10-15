import { createFileRoute, notFound } from "@tanstack/react-router";
import { CategoryJobs } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";
import { categoryBySlug } from "@/config/categories";

export const Route = createFileRoute("/jobs/category/$slug/")({
  loader: ({ params }) => {
    const category = categoryBySlug(params.slug);
    if (!category) throw notFound();
    return { slug: category.slug, name: category.name };
  },
  head: ({ loaderData }) =>
    loaderData ? pageHead(`${loaderData.name} jobs`, `Open ${loaderData.name.toLowerCase()} jobs across Jewish communities nationwide.`) : { meta: [{ title: "Category not found — JobsAnytime" }, { name: "robots", content: "noindex" }] },
  component: Page,
});

function Page() {
  const { slug } = Route.useLoaderData();
  return <CategoryJobs category={categoryBySlug(slug)!} />;
}
