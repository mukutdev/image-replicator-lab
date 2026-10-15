import { useMemo, useState } from "react";
import { notFound, createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/candidate-access")({
  // Postponed for launch: page hidden (shows "not found"); code kept for later.
  beforeLoad: () => { throw notFound(); },
  head: () => pageHead("Admin · Candidate access", "Log of every candidate profile view, contact and export by employers."),
  component: Page,
});

const companies = ["Lakewood Home Furnishings", "Monsey Medical Group", "Five Towns Logistics", "Boro Park Appliance", "Passaic Kosher Market"];
const users = ["Yosef Adler", "Rivka Klein", "Shlomo Gross", "Dovid Mayer", "Tova Engel"];
const candidates = ["Sarah L.", "Moshe K.", "Rachel B.", "David R.", "Miriam S.", "Leah F.", "Eli W."];
const actions = ["Profile view", "Contact", "Export"] as const;

const log = Array.from({ length: 24 }, (_, i) => {
  const ci = (i * 3) % companies.length;
  const d = new Date(2026, 9, 11, 17 - (i % 9), (i * 13) % 60); d.setDate(d.getDate() - Math.floor(i / 4));
  return { id: `ca${i}`, date: d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }), company: companies[ci]!, user: users[ci]!, candidate: candidates[(i * 5) % candidates.length]!, action: actions[i % 5 === 4 ? 2 : i % 3 === 1 ? 1 : 0]! };
});

function Page() {
  const [co, setCo] = useState("all");
  const [ac, setAc] = useState("all");
  const rows = useMemo(() => log.filter((r) => (co === "all" || r.company === co) && (ac === "all" || r.action === ac)), [co, ac]);
  return (
    <div className="space-y-4">
      <PageHeader title="Candidate access" description="Every profile view, contact and export by employers. Read-only." />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select value={co} onValueChange={setCo}><SelectTrigger className="sm:w-64"><SelectValue placeholder="Company" /></SelectTrigger>
          <SelectContent><SelectItem value="all">All companies</SelectItem>{companies.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
        <Select value={ac} onValueChange={setAc}><SelectTrigger className="sm:w-48"><SelectValue placeholder="Action" /></SelectTrigger>
          <SelectContent><SelectItem value="all">All actions</SelectItem>{actions.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
      </div>
      <p className="text-sm text-muted-foreground">{rows.length} entries</p>
      <div className="hidden overflow-hidden rounded-xl border border-border bg-surface md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-background text-xs uppercase tracking-wide text-muted-foreground">
            <tr>{["Date", "Company", "User", "Candidate", "Action"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="nums px-4 py-3 text-muted-foreground">{r.date}</td>
                <td className="px-4 py-3 font-medium text-ink">{r.company}</td>
                <td className="px-4 py-3">{r.user}</td>
                <td className="px-4 py-3">{r.candidate}</td>
                <td className="px-4 py-3"><ActionPill a={r.action} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-3 md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="rounded-xl border border-border bg-surface p-4 text-sm">
            <div className="flex items-center justify-between gap-2"><p className="font-semibold text-ink">{r.company}</p><ActionPill a={r.action} /></div>
            <p className="text-muted-foreground">{r.user} → {r.candidate}</p>
            <p className="nums text-xs text-muted-foreground">{r.date}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ActionPill({ a }: { a: string }) {
  const cls = a === "Export" ? "bg-destructive/10 text-destructive" : a === "Contact" ? "bg-primary/10 text-primary" : "bg-muted text-ink";
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{a}</span>;
}
