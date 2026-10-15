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
import { PRESCREEN, interviewCost } from "@/config/prescreen";
import { usePrescreen } from "@/lib/prescreen";
import { employerJobs } from "@/mocks";
import { levelClass } from "./employer.prescreening.$jobId";

export const Route = createFileRoute("/admin/prescreening")({
  head: () => pageHead("Admin · Prescreening", "AI interview prices, limits, recording retention, usage and interviews."),
  component: AdminPrescreening,
});

function AdminPrescreening() {
  const [cfg, setCfg] = useState({ ...PRESCREEN, topUpsText: PRESCREEN.topUps.join(", ") });
  const { interviews } = usePrescreen();
  const num = (k: "voicePrice" | "videoPrice" | "maxQuestions" | "answerSeconds" | "totalMinutes" | "retentionDays", label: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} inputMode="decimal" value={cfg[k]} onChange={(e) => setCfg({ ...cfg, [k]: Number(e.target.value.replace(/[^\d.]/g, "")) || 0 })} />
    </div>
  );
  const voice = interviews.filter((i) => i.media === "voice").length;
  const video = interviews.length - voice;
  const revenue = interviews.reduce((s, i) => s + interviewCost(i.media, i.minutes), 0);
  const stats = [
    { label: "Interviews this month", value: interviews.length },
    { label: "Voice / Video", value: `${voice} / ${video}` },
    { label: "Interview revenue", value: `$${revenue.toFixed(2)}` },
    { label: "Avg. length", value: `${Math.round(interviews.reduce((s, i) => s + i.minutes, 0) / Math.max(1, interviews.length))} min` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Prescreening" description="Settings for written questions and AI interviews." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => <div key={s.label} className="rounded-xl border border-border bg-surface p-4"><p className="text-sm text-muted-foreground">{s.label}</p><p className="nums mt-2 text-xl font-bold text-ink">{s.value}</p></div>)}
      </div>
      <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold text-ink">Settings</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {num("voicePrice", "Voice price ($ per 10 min)")}
          {num("videoPrice", "Video price ($ per 10 min)")}
          {num("maxQuestions", "Max questions")}
          {num("answerSeconds", "Time per answer (seconds)")}
          {num("totalMinutes", "Total time (minutes)")}
          {num("retentionDays", "Auto-delete recordings after (days)")}
          <div className="space-y-1.5"><Label htmlFor="tu">Top-up amounts ($)</Label><Input id="tu" value={cfg.topUpsText} onChange={(e) => setCfg({ ...cfg, topUpsText: e.target.value })} /></div>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3"><Label htmlFor="afu">AI follow-up questions</Label><Switch id="afu" checked={cfg.followUps} onCheckedChange={(v) => setCfg({ ...cfg, followUps: v })} /></div>
        </div>
        <Button onClick={() => toast.success("Settings saved (demo — resets on reload)")}>Save settings</Button>
      </section>
      <section className="overflow-x-auto rounded-xl border border-border bg-surface">
        <h2 className="border-b border-border px-4 py-3 text-sm font-semibold text-ink">Interviews</h2>
        <table className="stack-table w-full min-w-[560px] text-left text-sm">
          <thead className="bg-background text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-4 py-2">Candidate</th><th className="px-3 py-2">Job</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Match level</th><th className="px-3 py-2">Length</th><th className="px-3 py-2">Date</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {interviews.map((i) => (
              <tr key={i.id}>
                <td className="stack-primary px-4 py-2 font-medium text-ink">{i.candidate}</td>
                <td className="px-3 py-2">{employerJobs.find((j) => j.id === i.jobId)?.title ?? "—"}</td>
                <td className="px-3 py-2">{i.media === "voice" ? "Voice" : "Video"}</td>
                <td className="px-3 py-2"><span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", levelClass[i.level])}>{i.level}</span></td>
                <td className="nums px-3 py-2 text-muted-foreground">{i.minutes} min</td>
                <td className="nums px-3 py-2 text-muted-foreground">{i.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
