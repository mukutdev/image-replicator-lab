import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { EmptyState } from "./EmptyState";
import { PublicJobCard } from "./PublicJobCard";
import { JobCardSkeleton } from "@/components/motion/Skeletons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { listPublicJobs } from "@/lib/db/jobs";
import type { Category, Subcategory } from "@/config/categories";

/** Landing page body for /jobs/category/{slug} and /jobs/category/{slug}/{sub}. Live jobs from the database. */
export function CategoryJobs({ category, sub }: { category: Category; sub?: Subcategory | undefined }) {
  const f = { category: category.slug, subcategories: sub ? [sub.slug] : undefined };
  const q = useQuery({ queryKey: ["public-jobs", "category", f], queryFn: () => listPublicJobs(f) });
  const list = q.data?.rows ?? [];
  const total = q.data?.total ?? 0;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link to="/categories" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" />All categories</Link>
      <h1 className="mt-3 text-3xl font-bold text-ink">{sub ? `${sub.name} jobs` : `${category.name} jobs`}</h1>
      <p className="nums mt-1 text-muted-foreground">{sub ? `${category.name} · ` : ""}{q.isLoading ? "…" : total} open jobs</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link to="/jobs/category/$slug" params={{ slug: category.slug }} className={cn("rounded-full border px-3 py-1 text-sm", !sub ? "border-primary bg-primary/10 text-ink" : "border-border bg-surface text-ink hover:border-primary")}>All</Link>
        {category.subcategories.map((s) => (
          <Link key={s.slug} to="/jobs/category/$slug/$sub" params={{ slug: category.slug, sub: s.slug }} className={cn("rounded-full border px-3 py-1 text-sm", sub?.slug === s.slug ? "border-primary bg-primary/10 text-ink" : "border-border bg-surface text-ink hover:border-primary")}>{s.name}</Link>
        ))}
      </div>
      <div className="mt-8">
        {q.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <JobCardSkeleton key={i} />)}</div>
        ) : list.length ? (
          <div className="grid gap-4 md:grid-cols-2">{list.map((j, i) => <PublicJobCard key={j.id} job={j} index={i} />)}</div>
        ) : (
          <EmptyState title="No jobs here yet" description="New jobs in this category will show up here." action={<Button asChild variant="outline"><Link to="/jobs" search={{ category: category.slug }}>Search all jobs</Link></Button>} />
        )}
      </div>
      {total > list.length || list.length ? <Button asChild variant="outline" className="mt-6"><Link to="/jobs" search={{ category: category.slug, sub: sub?.slug }}>{total > list.length ? `See all ${total} with filters` : "Refine with filters"}</Link></Button> : null}
    </div>
  );
}
