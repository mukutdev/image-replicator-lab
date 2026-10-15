import { useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Mail, MessageCircle, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { ChoiceChip, PageHeader, toggleIn } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { categoryLabel, popularCategories } from "@/config/categories";
import { markets } from "@/mocks/markets";
import { setAlertCats, setAlertLocs, useAlertPrefs } from "@/lib/alert-prefs";

export const Route = createFileRoute("/candidate/alerts")({
  head: () => pageHead("Job alerts", "Choose which new jobs you hear about, and how."),
  component: AlertsPage,
});

const jobTypes = ["Full-time", "Part-time", "Contract", "Temporary"];
const frequencies = [
  { value: "instant", label: "Instant", hint: "As soon as a match appears" },
  { value: "daily", label: "Daily", hint: "One summary each morning" },
  { value: "weekly", label: "Weekly", hint: "Every Monday" },
];

function AlertsPage() {
  const { cats, locs } = useAlertPrefs();
  const toggleCat = (slug: string) =>
    setAlertCats(cats.some((c) => c.category === slug && !c.sub) ? cats.filter((c) => c.category !== slug) : [...cats, { category: slug }]);
  const toggleLoc = (slug: string) => setAlertLocs(locs.includes(slug) ? locs.filter((x) => x !== slug) : [...locs, slug]);
  const [types, setTypes] = useState(["Full-time"]);
  const [salary, setSalary] = useState(55);
  const [freq, setFreq] = useState("daily");
  const [email, setEmail] = useState(true);
  const [wa, setWa] = useState(true);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Job alerts" description="We'll only send jobs that match these choices." />

      <Card title="Categories"><div className="flex flex-wrap gap-2">{popularCategories().map((c) => <ChoiceChip key={c.slug} label={categoryLabel(c.slug)} selected={cats.some((x) => x.category === c.slug)} onToggle={() => toggleCat(c.slug)} />)}</div></Card>
      <Card title="Locations"><div className="flex flex-wrap gap-2">{markets.map((m) => <ChoiceChip key={m.slug} label={m.name} selected={locs.includes(m.slug)} onToggle={() => toggleLoc(m.slug)} />)}</div></Card>
      <Card title="Job types"><div className="flex flex-wrap gap-2">{jobTypes.map((c) => <ChoiceChip key={c} label={c} selected={types.includes(c)} onToggle={() => setTypes(toggleIn(types, c))} />)}</div></Card>

      <Card title="Minimum salary">
        <div className="flex items-center gap-4">
          <Slider value={[salary]} min={20} max={150} step={5} onValueChange={(v) => setSalary(v[0] ?? salary)} className="flex-1" aria-label="Minimum salary" />
          <span className="nums w-20 text-right font-semibold text-ink">${salary}K+</span>
        </div>
      </Card>

      <Card title="Email frequency">
        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup">
          {frequencies.map((f) => (
            <button key={f.value} type="button" role="radio" aria-checked={freq === f.value} onClick={() => setFreq(f.value)}
              className={cn("rounded-lg border p-3 text-left transition-colors", freq === f.value ? "border-primary bg-primary/5" : "border-border hover:border-primary/40")}>
              <p className={cn("text-sm font-semibold", freq === f.value ? "text-primary" : "text-ink")}>{f.label}</p>
              <p className="text-xs text-muted-foreground">{f.hint}</p>
            </button>
          ))}
        </div>
      </Card>

      <Card title="Where to send alerts">
        <div className="divide-y divide-border">
          <Channel icon={Mail} label="Email" hint="mukut@example.com" checked={email} onChange={setEmail} />
          <Channel icon={MessageCircle} label="WhatsApp" hint="+1 (732) •••-••42" checked={wa} onChange={setWa} />
          <Channel icon={Smartphone} label="SMS" hint="Text message alerts" checked={false} disabled />
        </div>
      </Card>

      <div className="flex justify-end">
        <Button size="lg" onClick={() => toast.success("Alert preferences saved")}>Save alerts</Button>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2 className="mb-4 text-base font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Channel({ icon: Icon, label, hint, checked, onChange, disabled }: { icon: typeof Mail; label: string; hint: string; checked: boolean; onChange?: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3 py-3 first:pt-0 last:pb-0", disabled && "opacity-60")}>
      <span className="flex size-9 items-center justify-center rounded-full bg-muted text-ink"><Icon className="size-4" /></span>
      <div className="flex-1">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          {label}
          {disabled ? <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">Coming soon</span> : null}
        </p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch checked={checked} onCheckedChange={(v) => onChange?.(v)} disabled={!!disabled} aria-label={`${label} alerts`} />
    </div>
  );
}
