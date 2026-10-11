import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Sparkles, MessageCircle, Send, ShieldCheck, Users, Reply } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { initialsOf } from "@/components/jobsanytime/PoolCandidateCard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { campaignCandidates, campaignStats, currentEmployer, employerJobMatches } from "@/mocks";

export const Route = createFileRoute("/employer/recruit")({
  head: () => pageHead("Recruit", "Run AI outreach campaigns to matched, opted-in candidates."),
  component: RecruitPage,
});

const thresholds = [
  { value: "strong", label: "Strong matches only" },
  { value: "good", label: "Good and above" },
  { value: "potential", label: "All matches" },
];

const statusClass: Record<string, string> = {
  Replied: "bg-match-strong text-match-strong-foreground",
  Contacted: "bg-match-good text-match-good-foreground",
  Queued: "bg-muted text-muted-foreground",
  "Not interested": "bg-muted text-muted-foreground line-through",
};

function RecruitPage() {
  const [jobId, setJobId] = useState(employerJobMatches[0]!.job_id);
  const [tier, setTier] = useState("good");
  const job = employerJobMatches.find((j) => j.job_id === jobId)!;
  const [msg, setMsg] = useState("");
  const [who, setWho] = useState("");
  const message = msg || `Hi {first_name}, ${currentEmployer.company_name} is hiring a ${job.title} in Lakewood. Based on your profile you look like a great fit. Interested in hearing more? Reply YES and we'll share details.`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader title="Recruit" description="Tell us who you need. We'll find the best candidates and help you reach out." />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="min-w-0 space-y-5 rounded-xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="font-semibold text-ink">New campaign</h2>
          <div className="space-y-1.5">
            <Label htmlFor="who" className="flex items-center gap-1.5"><Sparkles className="size-4 text-primary" />1. Describe who you need</Label>
            <Textarea id="who" rows={2} maxLength={300} value={who} onChange={(e) => setWho(e.target.value)} placeholder="e.g. friendly salesperson with furniture experience who can work Sundays in Lakewood" />
          </div>
          <div className="space-y-1.5">
            <Label>2. Choose a job</Label>
            <Select value={jobId} onValueChange={setJobId}>
              <SelectTrigger className="w-full"><SelectValue>{job.title}</SelectValue></SelectTrigger>
              <SelectContent>{employerJobMatches.map((j) => <SelectItem key={j.job_id} value={j.job_id}>{j.title}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>3. Match threshold</Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {thresholds.map((t) => (
                <button key={t.value} type="button" aria-pressed={tier === t.value} onClick={() => setTier(t.value)}
                  className={cn("rounded-lg border px-2 py-2.5 text-xs font-medium sm:text-sm", tier === t.value ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground hover:text-ink")}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="msg">4. Outreach message</Label>
            <Textarea id="msg" rows={4} maxLength={600} value={message} onChange={(e) => setMsg(e.target.value)} />
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">WhatsApp preview</p>
            <div className="rounded-xl bg-wa-bg p-4">
              <div className="ml-auto max-w-[85%] rounded-lg rounded-tr-sm bg-wa-bubble px-3 py-2 text-sm text-wa-text">
                {message.replace("{first_name}", "Sarah")}
                <p className="mt-1 text-right text-[10px] text-wa-muted">10:12 AM</p>
              </div>
            </div>
          </div>
          <p className="flex items-start gap-2 rounded-lg bg-match-strong/60 p-3 text-sm text-match-strong-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />Only candidates who opted in to hear from employers are contacted. Anyone can reply STOP at any time.
          </p>
          <Button className="w-full" onClick={() => toast.success(`Campaign started for ${job.title}`)}><Send className="size-4" />Start campaign</Button>
        </section>

        <section className="min-w-0 space-y-4">
          <div className="rounded-xl border border-border bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="min-w-0 font-semibold text-ink">Showroom Salesperson campaign</h2>
              <span className="flex items-center gap-1.5 text-xs font-medium text-match-strong-foreground"><span className="size-2 animate-pulse-dot rounded-full bg-emerald" />Running</span>
            </div>
            <div className="mt-4 grid grid-cols-3 divide-x divide-border text-center">
              {[
                { icon: Users, label: "Found", value: campaignStats.found },
                { icon: MessageCircle, label: "Contacted", value: campaignStats.contacted },
                { icon: Reply, label: "Replied", value: campaignStats.replied },
              ].map((s) => (
                <div key={s.label} className="px-2">
                  <s.icon className="mx-auto size-5 text-muted-foreground" />
                  <p className="nums mt-2 text-2xl font-bold text-ink">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(campaignStats.contacted / campaignStats.found) * 100}%` }} />
            </div>
            <p className="nums mt-2 text-xs text-muted-foreground">{campaignStats.contacted} of {campaignStats.found} contacted · 25% reply rate</p>
          </div>

          <div className="rounded-xl border border-border bg-surface">
            <h3 className="border-b border-border px-5 py-3 text-sm font-semibold text-ink">Candidates</h3>
            <ul className="divide-y divide-border">
              {campaignCandidates.map((c) => (
                <li key={c.name} className="flex items-center gap-3 px-5 py-3">
                  <Avatar className="size-9"><AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">{initialsOf(c.name)}</AvatarFallback></Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{c.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{c.title}</p>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold", statusClass[c.status])}>{c.status}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
