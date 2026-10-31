import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { pageHead } from "@/lib/seo";
import { addClient, removeClient, setEmployerType, useAccount } from "@/lib/employer-account";

export const Route = createFileRoute("/employer/clients")({
  head: () => pageHead("Clients", "The companies your agency hires for."),
  component: ClientsPage,
});

function ClientsPage() {
  const a = useAccount();
  const [f, setF] = useState({ name: "", logo: "", location: "" });
  const [err, setErr] = useState("");

  if (a.type !== "agency") {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-border bg-surface p-6 text-center">
        <Building2 className="mx-auto size-8 text-primary" />
        <h1 className="mt-3 text-xl font-bold text-ink">Clients are for recruiting agencies</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your account hires for its own company.</p>
        <Button className="mt-4" variant="outline" onClick={() => setEmployerType("agency")}>Switch to agency (demo)</Button>
      </div>
    );
  }

  const add = () => {
    if (!f.name.trim()) return setErr("Enter the client's name");
    addClient({ name: f.name.trim(), logo: f.logo.trim(), location: f.location.trim() });
    toast.success(`${f.name.trim()} added`);
    setF({ name: "", logo: "", location: "" }); setErr("");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="Clients" description="Companies you hire for. Pick one in “Hiring for” when you post a job." action={<Button asChild variant="outline"><Link to="/employer/jobs/new">Post a job</Link></Button>} />
      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold text-ink">Add client</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5"><Label htmlFor="cn">Client name</Label><Input id="cn" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={!!err} /></div>
          <div className="space-y-1.5"><Label htmlFor="cl">Logo link (optional)</Label><Input id="cl" placeholder="https://…" value={f.logo} onChange={(e) => setF({ ...f, logo: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="cloc">Location</Label><Input id="cloc" placeholder="e.g. Monsey, NY" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></div>
        </div>
        {err ? <p className="mt-2 text-sm text-destructive">{err}</p> : null}
        <Button className="mt-4" onClick={add}><Plus className="size-4" />Add client</Button>
      </section>
      <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
        {a.clients.length === 0 ? <li className="p-5 text-sm text-muted-foreground">No clients yet.</li> : null}
        {a.clients.map((c) => (
          <li key={c.id} className="flex items-center gap-3 p-4">
            {c.logo ? <img src={c.logo} alt={`${c.name} logo`} loading="lazy" decoding="async" width={40} height={40} className="size-10 rounded-lg object-cover" /> : <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-bold text-ink">{c.name.slice(0, 2).toUpperCase()}</span>}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{c.name}</p>
              <p className="truncate text-xs text-muted-foreground">{c.location || "No location"}</p>
            </div>
            <Button variant="ghost" size="icon" aria-label={`Remove ${c.name}`} onClick={() => { removeClient(c.id); toast.success(`${c.name} removed`); }}><Trash2 className="size-4" /></Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
