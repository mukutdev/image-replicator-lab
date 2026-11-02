import { MotionCard } from "@/components/motion/Framer";
import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Briefcase, CheckCircle2, Clock, FileText, Users, type LucideIcon } from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/admin/AdminKit";
import { SampleDataCard } from "@/components/admin/OverviewCards";
import { approveJob, dashboardStats, rejectJob, searchJobsForAdmin, type DashboardStats } from "@/lib/db/admin";
import { PostBadge } from "@/components/admin/PostBadge";
import { useSessionInfo } from "@/lib/auth";
import { categoryName } from "@/config/categories";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { REJECTION_REASONS } from "@/lib/job-review";

export const Route = createFileRoute("/admin/")({
  head: () => pageHead("Admin overview", "Platform health for JobsAnytime: jobs, applications and members."),
  component: Overview,
});

const chartCfg = {
  applications: { label: "Applications", color: "var(--primary)" },
  jobs: { label: "New jobs", color: "var(--accent-cyan)" },
  signups: { label: "Sign-ups", color: "var(--muted-foreground)" },
} satisfies ChartConfig;

const n = (v: number) => v.toLocaleString("en-US");
const err = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong.");

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
const STATUS: Record<string, [string, string]> = {
  applied: ["Applied", "bg-muted text-ink"],
  viewed: ["Viewed", "bg-accent text-accent-foreground"],
  interview: ["Interview", "bg-primary/10 text-primary"],
  hired: ["Hired", "bg-primary text-primary-foreground"],
  not_a_fit: ["Not a fit", "bg-destructive/10 text-destructive"],
};

function useCountUp(target: number) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = from.current;
    if (reduce || start === target) { setV(target); from.current = target; return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 700);
      setV(Math.round(start + (target - start) * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(step); else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}

function Stat({ label, value, hint, icon: Icon, warn, index = 0 }: { label: string; value: number; hint?: string; icon: LucideIcon; warn?: boolean; index?: number }) {
  const v = useCountUp(value);
  return (
    <MotionCard index={index} className={cn("h-full rounded-xl border bg-surface p-4 transition-[colors,box-shadow] duration-200 hover:shadow-card-hover", warn ? "border-warning bg-warning/10" : "border-border")}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <Icon className={cn("size-4", warn ? "text-warning" : "text-primary")} />
      </div>
      <p className="mt-2 text-2xl font-bold text-ink tabular-nums">{n(v)}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </MotionCard>
  );
}

function Overview() {
  const reviewJobs = useQuery({ queryKey: ["admin", "jobs", "queue"], queryFn: () => searchJobsForAdmin({ status: "pending_approval" }) });
  const qc = useQueryClient();
  const session = useSessionInfo();
  const [includeSample, setIncludeSample] = useState(false);
  const [rejecting, setRejecting] = useState<DashboardStats["pending_jobs"][number] | null>(null);
  const [approving, setApproving] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["admin", "dashboard", includeSample],
    queryFn: () => dashboardStats(includeSample),
    refetchInterval: 60_000,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin"] });
  const d = q.data;
  const first = (session.data?.fullName ?? "").trim().split(/\s+/)[0];
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  const approve = async (id: string, title: string) => {
    setApproving(id);
    try { await approveJob(id); toast.success(`“${title}” is now live.`); await refresh(); } catch (e) { err(e); } finally { setApproving(null); }
  };

  const maxCat = Math.max(1, ...(d?.top_categories.map((c) => c.jobs) ?? [1]));
  const daily = (d?.daily ?? []).map((r) => ({ ...r, label: new Date(r.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">{first ? `${greeting()}, ${first}` : "Welcome back"}</h1>
          <p className="text-sm text-muted-foreground">{today}</p>
        </div>
        {d && d.totals.sample_jobs > 0 && (
          <label className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink">
            <Switch checked={includeSample} onCheckedChange={setIncludeSample} />
            Include sample jobs ({n(d.totals.sample_jobs)})
          </label>
        )}
      </div>

      {q.isError && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">Couldn't load the dashboard. {q.error instanceof Error ? q.error.message : ""}</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {!d ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[104px] rounded-xl" />) : (
          <>
            <Stat label="Live jobs" value={d.totals.jobs_live} hint={`+${n(d.totals.jobs_posted_7d)} posted this week`} icon={Briefcase} />
            <Link to="/admin/jobs" search={{ status: "pending" }} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-primary">
              <Stat index={1} label="Waiting for approval" value={d.totals.jobs_pending} hint={d.totals.jobs_pending > 0 ? "Review now →" : "Nothing waiting"} icon={Clock} warn={d.totals.jobs_pending > 0} />
            </Link>
            <Stat index={2} label="Applications" value={d.totals.applications} hint={`+${n(d.totals.applications_7d)} this week`} icon={FileText} />
            <Stat index={3} label="Members" value={d.totals.employers + d.totals.candidates} hint={`+${n(d.totals.signups_7d)} this week`} icon={Users} />
          </>
        )}
      </div>

      <section className="min-w-0 rounded-xl border border-border bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">Activity, last 30 days</h2>
        {!d ? <Skeleton className="mt-3 h-64 w-full" /> : (
          <ChartContainer config={chartCfg} className="mt-3 h-64 w-full">
            <AreaChart data={daily} margin={{ left: -20, right: 8 }}>
              <defs>
                {(Object.keys(chartCfg) as (keyof typeof chartCfg)[]).map((k) => (
                  <linearGradient key={k} id={`fill-${k}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={`var(--color-${k})`} stopOpacity={k === "applications" ? 0.35 : 0.15} />
                    <stop offset="95%" stopColor={`var(--color-${k})`} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Area dataKey="signups" type="monotone" stroke="var(--color-signups)" fill="url(#fill-signups)" strokeWidth={1.5} />
              <Area dataKey="jobs" type="monotone" stroke="var(--color-jobs)" fill="url(#fill-jobs)" strokeWidth={1.5} />
              <Area dataKey="applications" type="monotone" stroke="var(--color-applications)" fill="url(#fill-applications)" strokeWidth={2} />
            </AreaChart>
          </ChartContainer>
        )}
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold text-ink">Needs your attention</h2>
          {!d ? <ListSkeleton /> : d.pending_jobs.length === 0 ? (
            <p className="mt-6 mb-4 flex items-center justify-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="size-4 text-primary" /> All caught up ✓</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {d.pending_jobs.map((j) => (
                <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{j.title}</p>
                    <p className="text-xs text-muted-foreground">{j.company ?? "—"} · {(() => { const full = reviewJobs.data?.rows.find((row) => row.id === j.id); return full ? <PostBadge job={full} /> : <span className="capitalize">{j.post_type}</span>; })()} · {timeAgo(j.submitted_at)}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" className="h-7" disabled={approving === j.id} onClick={() => approve(j.id, j.title)}>{approving === j.id ? "Approving…" : "Approve"}</Button>
                    <Button size="sm" variant="outline" className="h-7" onClick={() => setRejecting(j)}>Review</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="min-w-0 rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Recent applications</h2>
            <Link to="/admin/applications" className="text-xs font-medium text-primary hover:underline">View all</Link>
          </div>
          {!d ? <ListSkeleton /> : d.recent_applications.length === 0 ? (
            <p className="mt-6 mb-4 text-center text-sm text-muted-foreground">No applications yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {d.recent_applications.map((a) => {
                const [label, cls] = STATUS[a.status] ?? [a.status, "bg-muted text-ink"];
                return (
                  <li key={a.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{a.job_title}</p>
                      <p className="truncate text-xs text-muted-foreground">{a.company ?? "—"} · {a.candidate ?? "Candidate"}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", cls)}>{label}</span>
                      <p className="mt-1 text-[11px] text-muted-foreground">{timeAgo(a.created_at)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">Top categories</h2>
        {!d ? <ListSkeleton /> : d.top_categories.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No jobs yet.</p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {d.top_categories.map((c) => (
              <li key={c.category_slug} className="grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] items-center gap-3 text-sm sm:grid-cols-[minmax(0,14rem)_1fr_3rem]">
                <span className="truncate text-ink">{categoryName(c.category_slug)}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${(c.jobs / maxCat) * 100}%` }} />
                </span>
                <span className="text-right tabular-nums text-muted-foreground">{n(c.jobs)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <SampleDataCard />

      <ConfirmDialog
        open={!!rejecting} onOpenChange={(o) => !o && setRejecting(null)}
        title={`Reject “${rejecting?.title}”?`} description="The employer sees this reason and can edit and resubmit."
        reason="Reason for the employer" reasonRequired reasonOptions={REJECTION_REASONS} confirmLabel="Reject" loadingText="Rejecting…" destructive
        onConfirm={async (r) => { if (!rejecting) return; try { await rejectJob(rejecting.id, r); toast.success("Job rejected. The employer can see your reason."); await refresh(); } catch (e) { err(e); throw e; } }}
      />
    </div>
  );
}

function ListSkeleton() {
  return <div className="mt-3 space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}</div>;
}
