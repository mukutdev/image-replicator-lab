import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { MessageCircle, Pencil, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { pageHead } from "@/lib/seo";
import { logAction } from "@/lib/audit-log";
import { jobsInMarket, markets as seed, unmappedJobsMock, type Market } from "@/mocks/markets";

export const Route = createFileRoute("/admin/markets")({
  head: () => pageHead("Admin · Markets", "Manage JobsAnytime markets, ZIP coverage and WhatsApp groups."),
  component: AdminMarkets,
});

const candidatesFor = (i: number) => 40 + ((i * 137) % 900);

function AdminMarkets() {
  const [list, setList] = useState<Market[]>(seed);
  const [unmapped, setUnmapped] = useState(unmappedJobsMock);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Market | null>(null);
  const [zips, setZips] = useState("");
  const [adding, setAdding] = useState(false);
  const [nm, setNm] = useState({ city: "", state: "", zips: "" });
  const [assign, setAssign] = useState<Record<string, string>>({});

  const rows = useMemo(() => list.filter((m) => m.name.toLowerCase().includes(q.toLowerCase())), [list, q]);

  const saveZips = () => {
    if (!editing) return;
    const z = zips.split(/[\s,]+/).filter((x) => /^\d{5}$/.test(x));
    setList((l) => l.map((m) => (m.slug === editing.slug ? { ...m, zips: z } : m)));
    logAction("Edited market ZIP codes", "Job", editing.name, z.join(", "));
    toast.success(`ZIP codes updated for ${editing.name}`);
    setEditing(null);
  };
  const addMarket = () => {
    const city = nm.city.trim(), state = nm.state.trim().toUpperCase();
    if (!city || !/^[A-Z]{2}$/.test(state)) { toast.error("Enter a city and 2-letter state"); return; }
    const name = `${city}, ${state}`;
    const m: Market = { slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name, city, state, zips: nm.zips.split(/[\s,]+/).filter((x) => /^\d{5}$/.test(x)), whatsappGroup: `JA · ${city} Jobs`, lat: 0, lng: 0 };
    setList((l) => [...l, m].sort((a, b) => a.name.localeCompare(b.name)));
    logAction("Added market", "Job", name);
    toast.success(`${name} added`);
    setAdding(false); setNm({ city: "", state: "", zips: "" });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader title="Markets" description={`${list.length} markets · internal only, never shown to employers`} action={<Button onClick={() => setAdding(true)}><Plus className="size-4" />Add market</Button>} />

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold text-ink">Unmapped jobs <span className="nums text-sm font-normal text-muted-foreground">({unmapped.length})</span></h2>
        <p className="mt-1 text-sm text-muted-foreground">These job locations didn't match any market.</p>
        {unmapped.length ? (
          <ul className="mt-4 divide-y divide-border">
            {unmapped.map((j) => (
              <li key={j.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1"><p className="font-medium text-ink">{j.title} · {j.company}</p><p className="text-xs text-muted-foreground">{j.location} · Posted {j.posted}</p></div>
                <Select value={assign[j.id] ?? ""} onValueChange={(v) => setAssign((a) => ({ ...a, [j.id]: v }))}>
                  <SelectTrigger className="w-full sm:w-56"><SelectValue placeholder="Choose market" /></SelectTrigger>
                  <SelectContent>{list.map((m) => <SelectItem key={m.slug} value={m.slug}>{m.name}</SelectItem>)}</SelectContent>
                </Select>
                <Button variant="outline" disabled={!assign[j.id]} onClick={() => {
                  const m = list.find((x) => x.slug === assign[j.id]);
                  setUnmapped((u) => u.filter((x) => x.id !== j.id));
                  logAction("Assigned job to market", "Job", j.title, m?.name ?? "");
                  toast.success(`${j.title} assigned to ${m?.name}`);
                }}>Assign to market</Button>
              </li>
            ))}
          </ul>
        ) : <p className="mt-4 text-sm text-muted-foreground">All jobs are mapped.</p>}
      </section>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search markets" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="stack-table w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-border bg-background text-xs uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-5 py-3">Market</th><th className="px-3 py-3">State</th><th className="px-3 py-3">ZIP codes</th><th className="px-3 py-3 text-right">Jobs</th><th className="px-3 py-3 text-right">Candidates</th><th className="px-3 py-3">WhatsApp group</th><th className="px-3 py-3"><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((m) => (
              <tr key={m.slug}>
                <td className="stack-primary px-5 py-3 font-medium text-ink">{m.name}</td>
                <td className="px-3 py-3 text-muted-foreground">{m.state}</td>
                <td className="stack-primary nums px-3 py-3 text-xs text-muted-foreground">ZIPs: {m.zips.join(", ") || "—"}</td>
                <td className="nums px-3 py-3 text-right text-ink">{jobsInMarket(m.slug).length}<span className="md:hidden"> jobs</span></td>
                <td className="nums px-3 py-3 text-right text-ink">{candidatesFor(seed.indexOf(m) + 1)}<span className="md:hidden"> candidates</span></td>
                <td className="px-3 py-3"><span className="inline-flex items-center gap-1 text-xs text-foreground"><MessageCircle className="size-3.5 text-match-strong-foreground" />{m.whatsappGroup}</span></td>
                <td className="px-3 py-3 text-right"><Button size="sm" variant="ghost" onClick={() => { setEditing(m); setZips(m.zips.join(", ")); }}><Pencil className="size-4" />ZIPs</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>ZIP codes · {editing?.name}</DialogTitle></DialogHeader>
          <Label htmlFor="zips">ZIP codes (comma separated)</Label>
          <Input id="zips" className="nums" value={zips} onChange={(e) => setZips(e.target.value)} />
          <DialogFooter><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={saveZips}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add market</DialogTitle></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
            <div className="space-y-1.5"><Label htmlFor="mc">City / neighborhood</Label><Input id="mc" value={nm.city} maxLength={60} onChange={(e) => setNm({ ...nm, city: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="ms">State</Label><Input id="ms" value={nm.state} maxLength={2} placeholder="NY" onChange={(e) => setNm({ ...nm, state: e.target.value })} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="mz">ZIP codes</Label><Input id="mz" className="nums" value={nm.zips} onChange={(e) => setNm({ ...nm, zips: e.target.value })} placeholder="08701, 08527" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAdding(false)}>Cancel</Button><Button onClick={addMarket}>Add market</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
