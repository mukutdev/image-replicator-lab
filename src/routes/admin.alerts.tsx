import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Mail, MessageCircle, Smartphone } from "lucide-react";
import { PageHeader } from "@/components/jobsanytime";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { optInCounts, optLog, waStatusRows } from "@/mocks";
import { WA_STATUSES, waEligible, type WaStatus } from "@/lib/whatsapp";

export const Route = createFileRoute("/admin/alerts")({
  head: () => pageHead("Admin · Alerts & opt-ins", "Email, WhatsApp and SMS opt-ins and the recent consent log."),
  component: AlertsPage,
});

const icons = { Email: Mail, WhatsApp: MessageCircle, SMS: Smartphone } as const;

const pill: Record<WaStatus, string> = {
  "Not started": "bg-muted text-muted-foreground", Waiting: "bg-featured/15 text-ink", Active: "bg-match-strong text-match-strong-foreground",
  Paused: "bg-primary/10 text-primary", Stopped: "bg-destructive/10 text-destructive",
};

function AlertsPage() {
  const [f, setF] = useState<WaStatus | "All">("All");
  const rows = waStatusRows.filter((r) => f === "All" || r.status === f);
  return (
    <div className="space-y-5">
      <PageHeader title="Alerts & opt-ins" description="Who agreed to receive job alerts, on which channel." />
      <div className="grid gap-3 sm:grid-cols-3">
        {optInCounts.map((c) => {
          const Icon = icons[c.channel as keyof typeof icons];
          const off = c.channel === "SMS";
          return (
            <div key={c.channel} className={cn("rounded-xl border border-border bg-surface p-4", off && "opacity-60")}>
              <div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">{c.channel} opt-ins</p><Icon className="size-5 text-primary" /></div>
              <p className="nums mt-2 text-xl font-bold text-ink">{c.count.toLocaleString("en-US")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{c.change}</p>
            </div>
          );
        })}
      </div>
      <section className="overflow-x-auto rounded-xl border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">WhatsApp status</h2>
          <div className="flex flex-wrap gap-1.5">
            {(["All", ...WA_STATUSES] as const).map((s) => (
              <button key={s} type="button" onClick={() => setF(s)} className={cn("rounded-full border px-2.5 py-1 text-xs font-medium", f === s ? "border-primary bg-primary/10 text-ink" : "border-border text-muted-foreground")}>
                {s} <span className="nums">({s === "All" ? waStatusRows.length : waStatusRows.filter((r) => r.status === s).length})</span>
              </button>
            ))}
          </div>
        </div>
        <table className="stack-table w-full min-w-[560px] text-left text-sm">
          <thead className="bg-background text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-4 py-2">Candidate</th><th className="px-3 py-2">WhatsApp status</th><th className="px-3 py-2">Opted in</th><th className="px-3 py-2">Last alert sent</th><th className="px-3 py-2">Eligible</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="stack-primary px-4 py-2 font-medium text-ink">{r.name}</td>
                <td className="px-3 py-2"><span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", pill[r.status])}>{r.status}</span></td>
                <td className="nums px-3 py-2 text-muted-foreground">{r.optedIn}</td>
                <td className="nums px-3 py-2 text-muted-foreground">{r.lastAlert}</td>
                <td className="px-3 py-2">{waEligible(r.status) ? "Yes" : "No"}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">No candidates with this status.</td></tr> : null}
          </tbody>
        </table>
      </section>
      <section className="overflow-x-auto rounded-xl border border-border bg-surface">
        <h2 className="border-b border-border px-4 py-3 text-sm font-semibold text-ink">Recent opt-in / opt-out log</h2>
        <table className="stack-table w-full min-w-[560px] text-left text-sm">
          <thead className="bg-background text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-4 py-2">Candidate</th><th className="px-3 py-2">Channel</th><th className="px-3 py-2">Action</th><th className="px-3 py-2">How</th><th className="px-3 py-2">When</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {optLog.map((l) => (
              <tr key={l.id}>
                <td className="stack-primary px-4 py-2 font-medium text-ink">{l.name}</td>
                <td className="px-3 py-2">{l.channel}</td>
                <td className="px-3 py-2"><span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", l.action === "Opted in" ? "bg-match-strong text-match-strong-foreground" : "bg-destructive/10 text-destructive")}>{l.action}</span></td>
                <td className="px-3 py-2 text-muted-foreground">{l.via}</td>
                <td className="nums px-3 py-2 text-muted-foreground">{l.when}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
