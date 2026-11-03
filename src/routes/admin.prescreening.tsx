import { SHOW_UPCOMING } from "@/config/features";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { PRESCREEN } from "@/config/prescreen";
import { money, updatePricing, usePricing } from "@/config/plans";

export const Route = createFileRoute("/admin/prescreening")({
  head: () => pageHead("Admin · Prescreening", "AI interview prices, limits, recording retention, usage and interviews."),
  component: () => SHOW_UPCOMING ? <AdminPrescreening /> : <ComingSoon name="Prescreening" description="" />,
});

function AdminPrescreening() {
  const [cfg, setCfg] = useState({ ...PRESCREEN });
  const pr = usePricing();
  const num = (k: "maxQuestions" | "answerSeconds" | "totalMinutes" | "retentionDays", label: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} inputMode="decimal" value={cfg[k]} onChange={(e) => setCfg({ ...cfg, [k]: Number(e.target.value.replace(/[^\d.]/g, "")) || 0 })} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Prescreening" description="Settings for written questions and AI interviews." />
      <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold text-ink">Settings</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {num("maxQuestions", "Max questions")}
          {num("answerSeconds", "Time per answer (seconds)")}
          {num("totalMinutes", "Total time (minutes)")}
          {num("retentionDays", "Auto-delete recordings after (days)")}
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3"><Label htmlFor="afu">AI follow-up questions</Label><Switch id="afu" checked={cfg.followUps} onCheckedChange={(v) => setCfg({ ...cfg, followUps: v })} /></div>
        </div>
        <h3 className="pt-2 text-sm font-semibold text-ink">Allowances and overflow prices</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field id="al-post" label="Interviews per Standard/Featured post" value={pr.posts.standard.interviews} onChange={(n) => updatePricing((x) => { x.posts.standard.interviews = n; x.posts.featured.interviews = n; })} />
          {pr.monthly.map((m, i) => <Field key={m.id} id={`al-${m.id}`} label={`${m.name} · interviews / month`} value={m.interviews} onChange={(n) => updatePricing((x) => { const plan = x.monthly[i]; if (plan) plan.interviews = n; })} />)}
          <Field id="ov-voice" label="Overflow voice ($ per interview)" value={pr.overflow.voice} onChange={(n) => updatePricing((x) => { x.overflow.voice = n; })} />
          <Field id="ov-video" label="Overflow video ($ per interview)" value={pr.overflow.video} onChange={(n) => updatePricing((x) => { x.overflow.video = n; })} />
        </div>
        <p className="text-xs text-muted-foreground">Free posts include written questions only. These values are shared with Admin → Pricing.</p>
        <Button onClick={() => toast.success("Settings saved (demo — resets on reload)")}>Save settings</Button>
      </section>
      <section className="border-t border-border py-6"><h2 className="font-semibold text-ink">Interviews</h2><p className="mt-3 text-sm text-muted-foreground">No interviews yet</p></section>
    </div>
  );
}

function Field({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} inputMode="decimal" className="nums" value={value} onChange={(e) => onChange(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)} />
    </div>
  );
}
