import { Skeleton } from "@/components/ui/skeleton";

/** Shown by /employer, /candidate and /admin while sign-in context loads: sidebar, top bar, title and card skeletons. */
export function ShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-background" role="status" aria-label="Loading your dashboard">
      <aside className="hidden w-64 shrink-0 flex-col gap-2 border-r border-border bg-surface p-4 lg:flex">
        <Skeleton className="mb-4 h-8 w-36" />
        {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-border bg-surface px-4">
          <Skeleton className="h-9 w-full max-w-md" />
          <div className="flex items-center gap-2"><Skeleton className="size-8 rounded-full" /><Skeleton className="hidden h-4 w-24 sm:block" /></div>
        </header>
        <div className="space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[104px] rounded-xl" />)}</div>
          <div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-64 rounded-xl lg:col-span-2" /><Skeleton className="h-64 rounded-xl" /></div>
        </div>
      </div>
    </div>
  );
}
