import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

const chartCfg = {
  page_views: { label: "Page views", color: "var(--accent-cyan)" },
  visitors: { label: "Visitors", color: "var(--primary)" },
} satisfies ChartConfig;

/** Admin → Analytics daily chart (lazy-loaded so recharts never ships with the first admin paint). */
export default function VisitorsChart({ daily }: { daily: { label: string; visitors: number; page_views: number }[] }) {
  return (
    <ChartContainer config={chartCfg} className="mt-3 h-64 w-full">
      <AreaChart data={daily} margin={{ left: -20, right: 8 }}>
        <defs>
          {(Object.keys(chartCfg) as (keyof typeof chartCfg)[]).map((k) => (
            <linearGradient key={k} id={`fill-v-${k}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={`var(--color-${k})`} stopOpacity={k === "visitors" ? 0.35 : 0.15} />
              <stop offset="95%" stopColor={`var(--color-${k})`} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
        <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Area dataKey="page_views" type="monotone" stroke="var(--color-page_views)" fill="url(#fill-v-page_views)" strokeWidth={1.5} />
        <Area dataKey="visitors" type="monotone" stroke="var(--color-visitors)" fill="url(#fill-v-visitors)" strokeWidth={2} />
      </AreaChart>
    </ChartContainer>
  );
}
