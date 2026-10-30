import { createFileRoute } from "@tanstack/react-router";
import { Bell, Briefcase, Building2, DollarSign, FileText, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { PageHeader, StatTile } from "@/components/jobsanytime";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { pageHead } from "@/lib/seo";
import { adminStats, jobsPerWeek, signupSeries } from "@/mocks";
import { NeedsAttention, SampleDataCard } from "@/components/admin/OverviewCards";

export const Route = createFileRoute("/admin/")({
  head: () => pageHead("Admin overview", "Platform health for JobsAnytime: users, jobs, alerts and revenue."),
  component: Overview,
});

const signupCfg = { candidates: { label: "Candidates", color: "var(--primary)" }, employers: { label: "Employers", color: "var(--accent-cyan)" } } satisfies ChartConfig;
const jobsCfg = { jobs: { label: "Jobs posted", color: "var(--primary)" } } satisfies ChartConfig;
const n = (v: number) => v.toLocaleString("en-US");

function Overview() {
  return (
    <div className="space-y-5">
      <PageHeader title="Overview" description="Everything happening on JobsAnytime this month." />
      <NeedsAttention />
      <SampleDataCard />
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
