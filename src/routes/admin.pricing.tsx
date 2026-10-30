import { createFileRoute } from "@tanstack/react-router";
import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/jobsanytime";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { pageHead } from "@/lib/seo";
import { updatePricing, usePricing, type Pricing } from "@/config/plans";

export const Route = createFileRoute("/admin/pricing")({
  head: () => pageHead("Admin · Pricing", "Per-post prices, the 3-post pack, monthly plans, add-ons and interview allowances."),
  component: AdminPricing,
});

function Num({ id, label, value, onChange, step = 1 }: { id: string; label: string; value: number; onChange: (n: number) => void; step?: number }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm">{label}</Label>
      <Input id={id} type="number" min={0} step={step} className="nums" value={value} onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))} />
    </div>
  );
}
function Card({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-xl border border-border bg-surface p-5 sm:p-6"><h2 className="font-semibold text-ink">{title}</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div></section>;
}

function AdminPricing() {
  const p = usePricing();
  const up = (fn: (x: Pricing) => void) => updatePricing(fn);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Pricing" description="Every price and limit on the site comes from here. Same prices for companies and agencies." />
      <Card title="Per post">
        <Num id="std" label="Standard post ($)" value={p.posts.standard.price} onChange={(n) => up((x) => { x.posts.standard.price = n; })} />
        <Num id="feat" label="Featured post ($)" value={p.posts.featured.price} onChange={(n) => up((x) => { x.posts.featured.price = n; })} />
        <Num id="int" label="Interviews included per paid post" value={p.posts.standard.interviews} onChange={(n) => up((x) => { x.posts.standard.interviews = n; x.posts.featured.interviews = n; })} />
        <Num id="free-res" label="Free post: matched resumes unlocked" value={p.freeUnlockedResumes} onChange={(n) => up((x) => { x.freeUnlockedResumes = n; })} />
        <Num id="pack" label={`${p.pack.name} ($)`} value={p.pack.price} onChange={(n) => up((x) => { x.pack.price = n; })} />
      </Card>
      <Card title="Monthly plans">
        {p.monthly.map((m, i) => (
          <div key={m.id} className="space-y-3 rounded-lg border border-border p-3 sm:col-span-2 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0">
            <p className="font-medium text-ink sm:col-span-2">{m.name}</p>
            <Num id={`${m.id}-p`} label="Price ($/month)" value={m.price} onChange={(n) => up((x) => { x.monthly[i]!.price = n; })} />
            <Num id={`${m.id}-i`} label="Interviews / month" value={m.interviews} onChange={(n) => up((x) => { x.monthly[i]!.interviews = n; })} />
          </div>
        ))}
      </Card>
      <Card title="Add-ons and overflow">
        <Num id="fu" label="Featured upgrade on a live post ($)" value={p.addOns.featuredUpgrade} onChange={(n) => up((x) => { x.addOns.featuredUpgrade = n; })} />
        <Num id="wa" label="Extra WhatsApp round ($)" value={p.addOns.extraWhatsAppRound} onChange={(n) => up((x) => { x.addOns.extraWhatsAppRound = n; })} />
        <Num id="ov" label="Overflow voice interview ($)" step={0.1} value={p.overflow.voice} onChange={(n) => up((x) => { x.overflow.voice = n; })} />
        <Num id="ovv" label="Overflow video interview ($)" step={0.1} value={p.overflow.video} onChange={(n) => up((x) => { x.overflow.video = n; })} />
      </Card>
      <p className="flex gap-2 rounded-lg border border-border bg-background p-4 text-sm text-muted-foreground"><Info className="mt-0.5 size-4 shrink-0" />Changes show across the site right away (preview only — they reset on reload). Candidate search and contacting stay limited to Recruiter Agency.</p>
    </div>
  );
}
