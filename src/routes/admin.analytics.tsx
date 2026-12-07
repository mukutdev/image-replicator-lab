import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, MousePointerClick, Radio, UserPlus, Users } from "lucide-react";
import { PageContainer, PageHeader, SectionCard, StatCard } from "@/components/app";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useSessionInfo } from "@/lib/auth";
import { pageHead } from "@/lib/seo";
import { ANALYTICS_RANGES, pageLabel, share, siteAnalyticsQuery, sourceLabel } from "@/lib/admin-analytics";
import { GA_MEASUREMENT_ID, LUCKY_ORANGE_SITE_ID, POSTHOG_KEY } from "@/config/analytics";

// Charts load only when this page renders, so recharts never ships with the first admin paint.
const VisitorsChart = lazy(() => import("@/components/admin/VisitorsChart"));

export const Route = createFileRoute("/admin/analytics")({
  head: () => pageHead("Admin · Analytics", "How many people visit JobsAnytime, which pages they open and where they come from."),
  loader: ({ context }) => { void context.queryClient.prefetchQuery(siteAnalyticsQuery(context.session.userId, 30)); },
  component: Analytics,
});

const num = (v: number) => v.toLocaleString("en-US");
const dayLabel = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const DEVICE: Record<string, string> = { mobile: "Phone", tablet: "Tablet", desktop: "Computer" };
const WHO: Record<string, string> = { visitor: "Not signed in", candidate: "Job seekers", employer: "Employers" };

function Bars({ rows }: { rows: { label: string; value: number; note?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm text-muted-foreground">No visits yet.</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate capitalize text-ink" title={r.label}>{r.label}</span>
            <span className="nums shrink-0 text-muted-foreground">{num(r.value)}{r.note ? ` · ${r.note}` : ""}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-primary" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

function Analytics() {
  const session = useSessionInfo();
  const [days, setDays] = useState<number>(30);
  const q = useQuery(siteAnalyticsQuery(session.data?.userId, days));
  const a = q.data;
  const deviceTotal = a ? Object.values(a.devices).reduce((s, v) => s + v, 0) : 0;
  const whoTotal = a ? Object.values(a.who).reduce((s, v) => s + v, 0) : 0;

  return (
    <PageContainer size="default" className="space-y-5">
      <PageHeader title="Analytics" description="Visitors to the site (staff and bots are not counted). Updates every minute."
        action={<ToggleGroup type="single" value={String(days)} onValueChange={(v) => { if (v) setDays(Number(v)); }} variant="outline" aria-label="Time range">
          {ANALYTICS_RANGES.map((d) => <ToggleGroupItem key={d} value={String(d)} className="px-3">Last {d} days</ToggleGroupItem>)}
        </ToggleGroup>} />

      {q.isError ? <p className="text-sm text-destructive">{q.error instanceof Error ? q.error.message : "Couldn't load analytics."}</p> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {a ? <>
          <StatCard index={0} label="Visitors" value={num(a.visitors)} hint={`${num(a.new_visitors)} new`} icon={Users} />
          <StatCard index={1} label="Visitors today" value={num(a.today_visitors)} icon={UserPlus} />
          <StatCard index={2} label="On the site now" value={num(a.online_now)} hint="last 5 minutes" icon={Radio} />
          <StatCard index={3} label="Visits" value={num(a.visits)} hint={a.visitors ? `${(a.visits / a.visitors).toFixed(1)} per visitor` : undefined} icon={MousePointerClick} />
          <StatCard index={4} label="Page views" value={num(a.page_views)} hint={a.visits ? `${(a.page_views / a.visits).toFixed(1)} pages per visit` : undefined} icon={Eye} />
        </> : Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>

      <SectionCard title={`Visitors, last ${days} days`} description={a?.started_at ? `Counting since ${new Date(a.started_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.` : "Counting starts with the first visit after this update is published."}>
        {a ? <Suspense fallback={<Skeleton className="mt-3 h-64 w-full" />}><VisitorsChart daily={a.daily.map((d) => ({ ...d, label: dayLabel(d.date) }))} /></Suspense> : <Skeleton className="mt-3 h-64 w-full" />}
      </SectionCard>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Top pages" description="Most opened pages (views · visitors).">
          {a ? <Bars rows={a.top_pages.map((p) => ({ label: pageLabel(p.path), value: p.views, note: `${num(p.visitors)} people` }))} /> : <Skeleton className="h-48 w-full" />}
        </SectionCard>
        <SectionCard title="Where visitors come from" description="Visits by source. Add ?utm_source=whatsapp to links you share to see them here.">
          {a ? <Bars rows={a.sources.map((s) => ({ label: sourceLabel(s.source), value: s.visits }))} /> : <Skeleton className="h-48 w-full" />}
        </SectionCard>
        <SectionCard title="Devices">
          {a ? <Bars rows={Object.entries(a.devices).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ label: DEVICE[k] ?? k, value: v, note: `${share(v, deviceTotal)}%` }))} /> : <Skeleton className="h-24 w-full" />}
        </SectionCard>
        <SectionCard title="Who visits">
          {a ? <Bars rows={Object.entries(a.who).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ label: WHO[k] ?? k, value: v, note: `${share(v, whoTotal)}%` }))} /> : <Skeleton className="h-24 w-full" />}
        </SectionCard>
      </div>

      <SectionCard title={`Results, last ${days} days`}>
        {a ? <dl className="grid grid-cols-3 gap-3 text-center">
          {[["New sign-ups", a.signups], ["Applications", a.applications], ["Jobs posted", a.jobs_posted]].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-border bg-surface p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="nums mt-1 text-xl font-semibold text-ink">{num(Number(value))}</dd></div>
          ))}
        </dl> : <Skeleton className="h-20 w-full" />}
        <p className="mt-4 text-xs text-muted-foreground">
          Google Analytics: {GA_MEASUREMENT_ID ? <>on ({GA_MEASUREMENT_ID}) · <a className="text-primary underline" href="https://analytics.google.com/" target="_blank" rel="noreferrer">open</a></> : "not connected yet"}.{" "}
          Lucky Orange (click maps and recordings): {LUCKY_ORANGE_SITE_ID ? <>on · <a className="text-primary underline" href="https://app.luckyorange.com/" target="_blank" rel="noreferrer">open</a></> : "not connected yet"}.{" "}
          PostHog: {POSTHOG_KEY ? <>on · <a className="text-primary underline" href="https://us.posthog.com/" target="_blank" rel="noreferrer">open</a></> : "not connected yet"}.
        </p>
      </SectionCard>
    </PageContainer>
  );
}
