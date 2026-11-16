import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

const chartCfg = {
  applications: { label: "Applications", color: "var(--primary)" },
  jobs: { label: "New jobs", color: "var(--accent-cyan)" },
  signups: { label: "Sign-ups", color: "var(--muted-foreground)" },
} satisfies ChartConfig;

export default function ActivityChart({ daily }: { daily: Record<string, unknown>[] }) {
  return (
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
  );
}
