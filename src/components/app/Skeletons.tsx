import type React from "react";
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

/** Workspace layout routes (their guards run before the real shell mounts). */
const WORKSPACE_SHELLS = new Set(["/employer", "/candidate", "/admin", "/referrals"]);

/** Sidebar + top bar frame so a workspace never shows a page-wide skeleton without its menu. */
function ShellFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background lg:flex" role="status" aria-label="Loading workspace">
      <div className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col gap-2 border-r border-border bg-surface p-4 lg:flex" aria-hidden>
        <Skeleton className="h-7 w-28" />
        <Skeleton className="mt-3 h-9 w-full" />
        {Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className={cn("h-6", i % 4 === 0 ? "mt-3 w-16" : "w-full")} />)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex h-16 items-center gap-3 border-b border-border bg-surface px-4 sm:px-6" aria-hidden>
          <Skeleton className="h-4 w-40" /><Skeleton className="ml-auto h-9 w-56 max-md:hidden" /><Skeleton className="size-8 rounded-full" />
        </div>
        {children}
      </div>
    </div>
  );
}

/** Workspace page bodies, left-aligned at the same 1280px as PageContainer. */
const WS = "w-full max-w-[1280px] space-y-6 px-4 py-6 sm:px-6 lg:px-8";

function WorkspaceSkeleton({ path }: { path: string }) {
  if (/^\/(employer|candidate|admin)\/?$/.test(path)) return (
    <div className={WS} aria-hidden>
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <StatCardSkeleton key={i} />)}</div>
      <div className="grid gap-6 lg:grid-cols-3"><div className="space-y-6 lg:col-span-2"><CardSkeleton lines={4} /><TableSkeleton rows={4} /></div><div className="space-y-6"><CardSkeleton /><CardSkeleton lines={2} /><CardSkeleton lines={3} /></div></div>
    </div>
  );
  if (/employer\/recruit/.test(path)) return (
    <div className={WS} aria-hidden>
      <Skeleton className="h-8 w-40" /><Skeleton className="h-9 w-64" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"><div className="space-y-4">{[0, 1, 2].map((i) => <CardSkeleton key={i} lines={2} />)}</div><CardSkeleton className="hidden lg:block" lines={5} /></div>
    </div>
  );
  if (/employer\/(candidates|matches)/.test(path)) return (
    <div className={WS} aria-hidden>
      <Skeleton className="h-8 w-48" /><Skeleton className="h-16 w-full rounded-xl" />
      <div className="grid gap-3 xl:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <CardSkeleton key={i} lines={4} />)}</div>
    </div>
  );
  if (/settings|company|jobs\/new/.test(path)) return (
    <div className="w-full max-w-[760px] space-y-5 px-4 py-6 sm:px-6 lg:px-8" aria-hidden>
      <Skeleton className="h-8 w-56" />
      {[0, 1, 2, 3].map((i) => <div key={i} className="space-y-2"><Skeleton className="h-4 w-28" /><Skeleton className={i === 2 ? "h-40 w-full" : "h-12 w-full"} /></div>)}
    </div>
  );
  return (
    <div className={WS} aria-hidden>
      <Skeleton className="h-8 w-48" /><Skeleton className="h-10 w-full max-w-xl" /><Skeleton className="h-11 w-full" />
      <TableSkeleton rows={6} />
    </div>
  );
}

/** Generic page placeholder used while a page's data/guards load. */
export function PageSkeleton({ path: suppliedPath }: { path?: string } = {}) {
  const destination = useRouterState({ select: (s) => s.location.pathname });
  const path = suppliedPath ?? destination;
  // Workspace layout guard still running: draw the shell frame around the destination page's skeleton.
  if (suppliedPath && WORKSPACE_SHELLS.has(suppliedPath.replace(/\/$/, "") ) && !suppliedPath.endsWith("/")) {
    return <ShellFrame><WorkspaceSkeleton path={destination} /></ShellFrame>;
  }
  // Inside an already-mounted workspace shell: page-shaped body only.
  if (/^\/(employer|candidate|admin)(\/|$)/.test(path)) {
    return <div role="status" aria-label="Loading"><WorkspaceSkeleton path={path} /></div>;
  }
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
  if (path === "/employers") return (
    <div role="status" aria-label="Loading" className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3"><Skeleton className="h-3 w-24" /><Skeleton className="h-9 w-80 max-w-full" /><Skeleton className="h-4 w-[28rem] max-w-full" /></div>
        <Skeleton className="h-10 w-40" />
      </div>
      <div className="mt-8 max-w-3xl space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex gap-3"><Skeleton className="size-5 shrink-0 rounded-full" /><Skeleton className="h-4 flex-1" /></div>)}</div>
      <Skeleton className="mt-10 h-36 w-full rounded-xl" />
    </div>
  );
  if (path === "/categories") return (
    <div role="status" aria-label="Loading categories" className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <Skeleton className="h-9 w-56" /><Skeleton className="mt-3 h-4 w-72 max-w-full" />
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-xl border border-border bg-surface p-5">
            <Skeleton className="h-5 w-3/4" />
            {Array.from({ length: 4 + (i % 3) }, (_, j) => <Skeleton key={j} className="h-3.5 w-full" />)}
          </div>
        ))}
      </div>
    </div>
  );
  // Public text pages (help, terms, privacy, locations, job seekers…): heading + text lines, never the dashboard shape.
  if (!jobList && !table && !/^\/(notifications|messages)(\/|$)/.test(path)) return (
    <div role="status" aria-label="Loading" className="mx-auto w-full max-w-3xl space-y-4 px-4 py-10 sm:px-6">
      <Skeleton className="h-9 w-64 max-w-full" />
      {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className={i % 3 === 2 ? "h-4 w-2/3" : "h-4 w-full"} />)}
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
