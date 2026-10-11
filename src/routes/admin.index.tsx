import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Bell, Briefcase, Building2, DollarSign, FileText, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { PageHeader, StatTile } from "@/components/jobsanytime";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { adminStats, attentionItems, jobsPerWeek, signupSeries, type AttentionType } from "@/mocks";
import { logAction } from "@/lib/audit-log";
import { useState } from "react";

const attentionTypes: AttentionType[] = ["Reported users", "Reported jobs", "Flagged messages", "Sensitive information detected", "Failed payments"];

export const Route = createFileRoute("/admin/")({
  head: () => pageHead("Admin overview", "Platform health for JobsAnytime: users, jobs, alerts and revenue."),
  component: Overview,
});

const signupCfg = { candidates: { label: "Candidates", color: "var(--primary)" }, employers: { label: "Employers", color: "var(--accent-cyan)" } } satisfies ChartConfig;
const jobsCfg = { jobs: { label: "Jobs posted", color: "var(--primary)" } } satisfies ChartConfig;
const n = (v: number) => v.toLocaleString("en-US");

function Overview() {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const items = attentionItems.filter((a) => !dismissed.includes(a.id));
  return (
    <div className="space-y-5">
      <PageHeader title="Overview" description="Everything happening on JobsAnytime this month." />
      <section className="rounded-xl border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><AlertTriangle className="size-4 text-featured" />Needs attention <span className="nums rounded-full bg-featured/20 px-2 text-xs">{items.length}</span></h2>
          <Link to="/admin/audit-log" className="text-xs font-medium text-primary hover:text-primary-hover">Audit log</Link>
        </div>
        <div className="divide-y divide-border">
          {attentionTypes.map((type) => {
            const group = items.filter((a) => a.type === type);
            if (!group.length) return null;
            return (
              <div key={type}>
                <p className="flex items-center gap-2 bg-background px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{type}<span className="nums rounded-full bg-muted px-1.5">{group.length}</span></p>
                <ul className="divide-y divide-border">
                  {group.map((a) => (
                    <li key={a.id} className="flex flex-col gap-2 px-4 py-2.5 text-sm sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-ink">{a.title}</p>
                        <p className="truncate text-xs text-muted-foreground">{a.reason} · {a.when}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button asChild size="sm" variant="outline" className="h-7"><Link to={a.to}>Review</Link></Button>
                        <Button size="sm" variant="ghost" className="h-7 text-muted-foreground" onClick={() => { setDismissed((d) => [...d, a.id]); logAction("Dismiss", "Report", a.title, "Dismissed from Needs attention"); }}>Dismiss</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {!items.length ? <p className="px-4 py-6 text-center text-sm text-muted-foreground">All clear. Nothing needs attention.</p> : null}
        </div>
      </section>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile label="Total candidates" value={n(adminStats.candidates)} hint="+8.2% vs last month" icon={Users} />
        <StatTile label="Employers" value={n(adminStats.employers)} hint="+14 this month" icon={Building2} />
        <StatTile label="Active jobs" value={n(adminStats.activeJobs)} hint="+5.1%" icon={Briefcase} />
        <StatTile label="Applications (Sep)" value={n(adminStats.applicationsMonth)} hint="+11.4%" icon={FileText} />
        <StatTile label="Alerts sent" value={n(adminStats.alertsSent)} hint="Email + WhatsApp" icon={Bell} />
        <StatTile label="Revenue (Sep)" value={`$${n(adminStats.revenueMonth)}`} hint="+6.7%" icon={DollarSign} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold text-ink">Signups over time</h2>
          <ChartContainer config={signupCfg} className="mt-3 h-56 w-full">
            <LineChart data={signupSeries} margin={{ left: -16, right: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line dataKey="candidates" stroke="var(--color-candidates)" strokeWidth={2} dot={false} />
              <Line dataKey="employers" stroke="var(--color-employers)" strokeWidth={2} dot={false} />
            </LineChart>
          </ChartContainer>
        </section>
        <section className="min-w-0 rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold text-ink">Jobs posted per week</h2>
          <ChartContainer config={jobsCfg} className="mt-3 h-56 w-full">
            <BarChart data={jobsPerWeek} margin={{ left: -16, right: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="week" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="jobs" fill="var(--color-jobs)" radius={4} />
            </BarChart>
          </ChartContainer>
        </section>
      </div>

    </div>
  );
}
