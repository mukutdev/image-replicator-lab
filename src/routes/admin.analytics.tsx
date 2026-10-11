import { createFileRoute } from "@tanstack/react-router";
import { Download, FileBarChart } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { reports, topLocations } from "@/mocks";

export const Route = createFileRoute("/admin/analytics")({
  head: () => pageHead("Admin · Analytics", "Marketplace, revenue and alert reports."),
  component: ReportsPage,
});

function ReportsPage() {
  const max = Math.max(...topLocations.map((l) => l.jobs));
  return (
    <div className="space-y-5">
      <PageHeader title="Analytics" description="Download summaries of how the marketplace is doing." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ul className="min-w-0 divide-y divide-border rounded-xl border border-border bg-surface">
          {reports.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-4 py-3">
              <FileBarChart className="size-5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">{r.name}</p>
                <p className="truncate text-xs text-muted-foreground">{r.desc} · {r.period} · updated {r.updated}</p>
              </div>
              <Button size="sm" variant="outline" className="h-8" onClick={() => toast("CSV export comes later")}><Download className="size-4" />CSV</Button>
            </li>
          ))}
        </ul>
        <section className="min-w-0 rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold text-ink">Active jobs by location</h2>
          <ul className="mt-3 space-y-2.5">
            {topLocations.map((l) => (
              <li key={l.town} className="text-sm">
                <div className="flex justify-between"><span className="text-foreground">{l.town}</span><span className="nums font-medium text-ink">{l.jobs}</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(l.jobs / max) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
