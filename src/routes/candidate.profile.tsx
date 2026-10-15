import { useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { ChoiceChip, PageHeader, toggleIn } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { pageHead } from "@/lib/seo";
import { currentCandidate } from "@/mocks";
import { CategoryPicker } from "@/components/jobsanytime";
import { categoryLabel } from "@/config/categories";
import { setPreferredCategories, usePreferredCategories } from "@/lib/candidate-prefs";

export const Route = createFileRoute("/candidate/profile")({
  head: () => pageHead("Your profile", "Personal details, work preferences and privacy settings."),
  component: ProfilePage,
});

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().trim().email("Enter a valid email").max(120),
  phone: z.string().trim().max(30),
  city: z.string().trim().max(60),
  headline: z.string().trim().max(120),
});

function ProfilePage() {
  const [form, setForm] = useState({
    name: currentCandidate.full_name, email: currentCandidate.email, phone: currentCandidate.phone,
    city: `${currentCandidate.city}, ${currentCandidate.state}`, headline: currentCandidate.headline,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const prefCats = usePreferredCategories();
  /** Alert channels; sms stays false until SMS launches (field kept for later). */
  const [channels, setChannels] = useState({ email: true, whatsapp: true, sms: false });
  const [modes, setModes] = useState(["On-site", "Hybrid"]);
  const [salMin, setSalMin] = useState("");
  const [salMax, setSalMax] = useState("");
  const [visible, setVisible] = useState(true);

  const save = () => {
    const r = schema.safeParse(form);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    toast.success("Profile saved");
  };

  const f = (k: keyof typeof form, label: string, type = "text") => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} type={type} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} aria-invalid={!!errors[k]} />
      {errors[k] ? <p className="text-xs text-destructive">{errors[k]}</p> : null}
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Your profile" description="The better we know you, the better your matches." />

      <Card title="Personal details">
        <div className="grid gap-4 sm:grid-cols-2">
          {f("name", "Full name")}
          {f("email", "Email", "email")}
          {f("phone", "Phone", "tel")}
          {f("city", "City")}
        </div>
        <div className="mt-4 space-y-1.5">
          <Label htmlFor="headline">Headline</Label>
          <Textarea id="headline" rows={2} maxLength={120} value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} />
        </div>
      </Card>

      <Card title="Work preferences">
        <div className="space-y-5">
          <div className="space-y-2">
            <Label>Preferred categories</Label>
            <CategoryPicker value={undefined} onChange={(v) => { if (!prefCats.some((p) => p.category === v.category && p.sub === v.sub)) setPreferredCategories([...prefCats, v]); }} />
            <div className="flex flex-wrap gap-2">
              {prefCats.map((p) => (
                <button key={p.category + (p.sub ?? "")} type="button" onClick={() => setPreferredCategories(prefCats.filter((x) => x !== p))} className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-3 py-1 text-xs font-medium text-ink hover:border-primary">
                  {categoryLabel(p.category, p.sub)}<span aria-label="Remove">×</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">We use these as one signal when matching you to jobs.</p>
          </div>
          <div className="space-y-2">
            <Label>Work mode</Label>
            <div className="flex flex-wrap gap-2">{["On-site", "Hybrid", "Remote"].map((c) => <ChoiceChip key={c} label={c} selected={modes.includes(c)} onToggle={() => setModes(toggleIn(modes, c))} />)}</div>
          </div>
          <div className="space-y-2">
            <Label>Salary expectations (per year)</Label>
            <div className="flex items-center gap-2">
              <Input inputMode="numeric" placeholder="Min, e.g. 55,000" value={salMin} onChange={(e) => setSalMin(e.target.value.replace(/[^\d,]/g, "").slice(0, 9))} />
              <span className="text-muted-foreground">–</span>
              <Input inputMode="numeric" placeholder="Max, e.g. 70,000" value={salMax} onChange={(e) => setSalMax(e.target.value.replace(/[^\d,]/g, "").slice(0, 9))} />
            </div>
            {!salMin ? <p className="text-xs text-muted-foreground">Adding this raises your profile strength to 85%.</p> : null}
          </div>
        </div>
      </Card>

      <Card title="Alert channels">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Phone</span>
            <span className="nums font-semibold text-ink">{form.phone || "Not added"}</span>
            {form.phone ? <span className="rounded-full bg-match-strong px-2 py-0.5 text-[11px] font-semibold text-match-strong-foreground">Verified ✓</span> : null}
          </div>
          {([["email", "Email", false, ""], ["whatsapp", "WhatsApp", false, ""], ["sms", "SMS", true, "SMS coming soon"]] as const).map(([k, l, off, note]) => (
            <div key={k} className={off ? "flex items-center justify-between opacity-60" : "flex items-center justify-between"}>
              <Label htmlFor={`ch-${k}`} className="text-sm text-ink">{l}{note ? <span className="ml-2 text-xs text-muted-foreground">{note}</span> : null}</Label>
              <Switch id={`ch-${k}`} disabled={off} checked={channels[k]} onCheckedChange={(v) => setChannels({ ...channels, [k]: v })} />
            </div>
          ))}
        </div>
      </Card>

      <Card title="Privacy">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-ink">{visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</span>
          <div className="flex-1">
            <Label htmlFor="visible" className="text-sm font-semibold text-ink">Let employers find my profile</Label>
            <p className="text-sm text-muted-foreground">{visible ? "Verified employers can see your profile and invite you to apply." : "Only employers you apply to can see your profile."}</p>
          </div>
          <Switch id="visible" checked={visible} onCheckedChange={setVisible} />
        </div>
      </Card>

      <div className="flex justify-end"><Button size="lg" onClick={save}>Save profile</Button></div>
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
