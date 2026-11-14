import { Skeleton } from "@/components/ui/skeleton";
import { useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

/** Placeholders that match the real cards: same radius, border, gutter and rhythm. */

export function StatCardSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-card" aria-hidden>
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-7 w-16" />
    </div>
  );
}

export function CardSkeleton({ lines = 3, className }: { lines?: number; className?: string | undefined }) {
  return (
    <div className={cn("rounded-xl border border-border bg-surface p-4 shadow-card", className)} aria-hidden>
      <Skeleton className="h-4 w-2/3" />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={`mt-2 h-3 ${i % 2 ? "w-1/3" : "w-1/2"}`} />
      ))}
    </div>
  );
}

/** Alias kept for existing job-list callers. */
export function JobCardSkeleton({ className }: { className?: string | undefined } = {}) {
  return <CardSkeleton className={className} lines={2} />;
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-card" aria-hidden>
      <div className="flex items-center gap-4 border-b border-border bg-muted px-4 py-2">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-3 w-20" />
        <Skeleton className="ml-auto h-3 w-12" />
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-border px-4 py-3 last:border-0">
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-3 flex-1" />
          <Skeleton className="hidden h-3 w-24 sm:block" />
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Generic page placeholder used while a page's data/guards load. */
export function PageSkeleton({ path: suppliedPath }: { path?: string } = {}) {
  const destination = useRouterState({ select: (s) => s.location.pathname });
  const path = suppliedPath ?? destination;
  const form = /signup|login|password|welcome|setup-company|jobs\/new|profile|company$/.test(path);
  const detail = /^\/jobs\/[^/]+$/.test(path) && !path.includes("category") && !path.includes("location");
  const jobList = path.startsWith("/jobs") && !detail;
  const table = /applications|audit|\/admin\/.+|employer\/jobs\/?$/.test(path);
  if (form) return (
    <div role="status" aria-label="Loading form" className="mx-auto w-full max-w-3xl space-y-5 px-4 py-10">
      <Skeleton className="h-8 w-56" />
      {[0, 1, 2, 3].map((i) => <div key={i} className="space-y-2"><Skeleton className="h-4 w-28" /><Skeleton className={i === 2 ? "h-40 w-full" : "h-12 w-full"} /></div>)}
    </div>
  );
  if (detail) return (
    <div role="status" aria-label="Loading job" className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <Skeleton className="h-5 w-48" /><Skeleton className="h-52 w-full rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]"><div className="space-y-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div><Skeleton className="h-60 w-full" /></div>
    </div>
  );
  if (jobList || table) return (
    <div role="status" aria-label={jobList ? "Loading jobs" : "Loading list"} className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <Skeleton className="h-8 w-56" /><Skeleton className="h-12 w-full" />
      {table ? <TableSkeleton rows={6} /> : <div className="grid gap-4 lg:grid-cols-[280px_1fr]"><Skeleton className="hidden h-96 lg:block" /><div className="grid gap-3 md:grid-cols-2">{[0, 1, 2, 3, 4, 5].map((i) => <JobCardSkeleton key={i} />)}</div></div>}
    </div>
  );
  return (
    <div role="status" aria-label="Loading" className="animate-page-in mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <Skeleton className="h-7 w-48" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <StatCardSkeleton key={i} />)}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => <JobCardSkeleton key={i} />)}
      </div>
      <TableSkeleton rows={4} />
    </div>
  );
}
