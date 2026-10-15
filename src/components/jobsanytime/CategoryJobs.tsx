import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { EmptyState, JobCard } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { jobs } from "@/mocks";
import type { Category, Subcategory } from "@/config/categories";

/** Landing page body for /jobs/category/{slug} and /jobs/category/{slug}/{sub}. */
export function CategoryJobs({ category, sub }: { category: Category; sub?: Subcategory | undefined }) {
  const list = jobs.filter((j) => j.category === category.slug && (!sub || j.subcategory === sub.slug));
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link to="/categories" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" />All categories</Link>
      <h1 className="mt-3 text-3xl font-bold text-ink">{sub ? `${sub.name} jobs` : `${category.name} jobs`}</h1>
      <p className="nums mt-1 text-muted-foreground">{sub ? `${category.name} · ` : ""}{list.length} open jobs</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link to="/jobs/category/$slug" params={{ slug: category.slug }} className={cn("rounded-full border px-3 py-1 text-sm", !sub ? "border-primary bg-primary/10 text-ink" : "border-border bg-surface text-ink hover:border-primary")}>All</Link>
        {category.subcategories.map((s) => (
          <Link key={s.slug} to="/jobs/category/$slug/$sub" params={{ slug: category.slug, sub: s.slug }} className={cn("rounded-full border px-3 py-1 text-sm", sub?.slug === s.slug ? "border-primary bg-primary/10 text-ink" : "border-border bg-surface text-ink hover:border-primary")}>{s.name}</Link>
        ))}
      </div>
      <div className="mt-8">
        {list.length ? (
          <div className="grid gap-4 md:grid-cols-2">{list.map((j) => <JobCard key={j.id} job={j} />)}</div>
        ) : (
          <EmptyState title="No jobs here yet" description="New jobs in this category will show up here." action={<Button asChild variant="outline"><Link to="/jobs" search={{ category: category.slug }}>Search all jobs</Link></Button>} />
        )}
      </div>
      {list.length ? <Button asChild variant="outline" className="mt-6"><Link to="/jobs" search={{ category: category.slug, sub: sub?.slug }}>Refine with filters</Link></Button> : null}
    </div>
  );
}
