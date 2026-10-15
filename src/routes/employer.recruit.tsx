import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Sparkles, MessageCircle, Send, ShieldCheck, Users, Reply, X, Pencil, Check, Star, Trophy } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { initialsOf } from "@/components/jobsanytime/PoolCandidateCard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { currentEmployer, employerJobs } from "@/mocks";
import {
  campaignStats, canWhatsApp, displayName, fillTemplate, parseCriteria, pool, sendOutreach, setStage, STAGES, tierCounts, useOutreach,
  type Channel, type Criterion, type Stage, type Tier,
} from "@/lib/recruit";

export const Route = createFileRoute("/employer/recruit")({
  validateSearch: (s: { job?: unknown }): { job?: string } => (typeof s.job === "string" ? { job: s.job } : {}),
  head: () => pageHead("Recruit", "Run AI outreach campaigns to matched, opted-in candidates."),
  component: RecruitPage,
});

const tierClass: Record<Tier, string> = {
  Strong: "bg-match-strong text-match-strong-foreground",
  Good: "bg-match-good text-match-good-foreground",
  Potential: "bg-match-potential text-match-potential-foreground",
};
const stageClass: Record<Stage, string> = {
  Contacted: "bg-muted text-muted-foreground",
  Replied: "bg-match-good text-match-good-foreground",
  Interview: "bg-primary/10 text-primary",
  Hired: "bg-match-strong text-match-strong-foreground",
  "Not a fit": "bg-muted text-muted-foreground line-through",
};
const channels: { value: Channel; label: string }[] = [
  { value: "in-app", label: "In-app message" },
  { value: "email", label: "Email" },
  { value: "whatsapp", label: "WhatsApp (opted-in only)" },
];
const DEFAULT_TPL = "Hi {first_name}, {company} is hiring a {job_title} in {location}. Based on your profile you look like a great fit. Interested in hearing more?";

function RecruitPage() {
  const { job: jobId } = Route.useSearch();
  const job = employerJobs.find((j) => j.id === jobId);
  const [who, setWho] = useState(job ? `${job.title} in ${job.location}` : "");
  const [criteria, setCriteria] = useState<Criterion[] | null>(() => (job ? parseCriteria(`${job.title} in ${job.location}`, job) : null));
  const [editing, setEditing] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [tpl, setTpl] = useState(DEFAULT_TPL);
  const [channel, setChannel] = useState<Channel>("in-app");
  const campaign = `${job?.title ?? criteria?.[0]?.value ?? "New"} campaign`;
  const role = criteria?.find((c) => c.key === "role")?.value ?? "role";
  const loc = criteria?.find((c) => c.key === "location")?.value.split(" ·")[0] ?? "Lakewood";

  const found = useMemo(() => (criteria ? pool : []), [criteria]);
  const counts = tierCounts(found);
  const outreach = useOutreach();
  const shown = outreach.filter((o) => o.campaign === campaign || (!criteria && o.campaign === "Showroom Salesperson campaign"));
  const list = shown.length ? shown : outreach.filter((o) => o.campaign === "Showroom Salesperson campaign");
  const stats = campaignStats(list);
  const listTitle = shown.length ? (list[0]?.campaign ?? campaign) : "Showroom Salesperson campaign";

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const selectedList = found.filter((c) => selected.has(c.id));
  const reachable = channel === "whatsapp" ? selectedList.filter(canWhatsApp) : selectedList;
  const preview = fillTemplate(tpl, { first_name: selectedList[0]?.first ?? "Sarah", company: currentEmployer.company_name, job_title: role, location: loc });

  const send = () => {
    const n = sendOutreach(reachable.map((c) => ({
      candidateId: c.id, name: displayName(c), campaign, job: role, channel,
      body: fillTemplate(tpl, { first_name: c.first, company: currentEmployer.company_name, job_title: role, location: loc }),
    })));
    const skipped = selectedList.length - reachable.length;
    toast.success(`Sent to ${n} candidate${n === 1 ? "" : "s"}${skipped ? ` · ${skipped} skipped (no WhatsApp opt-in)` : ""}`);
    setSelected(new Set());
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader title="Recruit" description="Tell us who you need. We'll find the best candidates and help you reach out." />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="min-w-0 space-y-5 rounded-xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="font-semibold text-ink">New campaign{job ? <span className="font-normal text-muted-foreground"> · from {job.title}</span> : null}</h2>
          <div className="space-y-1.5">
            <Label htmlFor="who" className="flex items-center gap-1.5"><Sparkles className="size-4 text-primary" />1. Describe who you need</Label>
            <Textarea id="who" rows={2} maxLength={300} value={who} onChange={(e) => setWho(e.target.value)} placeholder="e.g. friendly salesperson with furniture experience, 3 years, who can work Sundays in Lakewood, $22/hr" />
            <Button variant="outline" disabled={!who.trim()} onClick={() => { setCriteria(parseCriteria(who, job)); setSelected(new Set()); }}><Sparkles className="size-4" />Find candidates</Button>
          </div>

          {criteria ? (
            <>
              <div className="space-y-2">
                <Label>2. AI criteria</Label>
                <div className="flex flex-wrap gap-2">
                  {criteria.map((c) => editing === c.key ? (
                    <form key={c.key} className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); setEditing(null); }}>
                      <Input autoFocus aria-label={c.label} className="h-8 w-48 text-xs" value={c.value} onChange={(e) => setCriteria(criteria.map((x) => x.key === c.key ? { ...x, value: e.target.value } : x))} />
                      <Button type="submit" size="icon" variant="ghost" className="size-8" aria-label="Done"><Check className="size-4" /></Button>
                    </form>
                  ) : (
                    <span key={c.key} className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-3 py-1 text-xs text-ink">
                      <span className="text-muted-foreground">{c.label}:</span><span className="font-medium">{c.value}</span>
                      <button type="button" aria-label={`Edit ${c.label}`} onClick={() => setEditing(c.key)}><Pencil className="size-3" /></button>
                      <button type="button" aria-label={`Remove ${c.label}`} onClick={() => setCriteria(criteria.filter((x) => x.key !== c.key))}><X className="size-3" /></button>
                    </span>
                  ))}
                </div>
                <p className="nums rounded-lg bg-background p-3 text-sm font-semibold text-ink">
                  Found {counts.total} candidates: {counts.Strong} Strong, {counts.Good} Good, {counts.Potential} Potential
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>3. Review and select</Label>
                  <Button variant="ghost" size="sm" onClick={() => setSelected(new Set([...selected, ...found.filter((c) => c.tier === "Strong").map((c) => c.id)]))}>Select all Strong</Button>
                </div>
                <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                  {found.map((c) => (
                    <li key={c.id}>
                      <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5">
                        <Checkbox className="mt-0.5" checked={selected.has(c.id)} onCheckedChange={() => toggle(c.id)} aria-label={`Select ${displayName(c)}`} />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">{displayName(c)}<span className={cn("rounded-full px-2 py-0.5 text-[11px]", tierClass[c.tier])}>{c.tier}</span>{canWhatsApp(c) ? <MessageCircle className="size-3.5 text-muted-foreground" aria-label="WhatsApp opted in" /> : null}</span>
                          <span className="block truncate text-xs text-muted-foreground">✓ {c.reason}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
                <p className="nums text-xs text-muted-foreground">{selected.size} selected</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="msg">4. Outreach message</Label>
                <Textarea id="msg" rows={4} maxLength={600} value={tpl} onChange={(e) => setTpl(e.target.value)} />
                <div className="flex flex-wrap gap-1.5">
                  {["first_name", "company", "job_title", "location"].map((v) => (
                    <button key={v} type="button" onClick={() => setTpl(`${tpl} {${v}}`)} className="rounded border border-border px-2 py-0.5 font-mono text-[11px] text-muted-foreground hover:text-ink">{`{${v}}`}</button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Send by</Label>
                <Select value={channel} onValueChange={(v) => setChannel(v as Channel)}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{channels.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                </Select>
                {channel === "whatsapp" && selectedList.length > reachable.length ? (
                  <p className="text-xs text-muted-foreground">{selectedList.length - reachable.length} selected haven't opted in to WhatsApp and will be skipped.</p>
                ) : null}
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Preview</p>
                <div className="rounded-xl bg-wa-bg p-4">
                  <div className="ml-auto max-w-[85%] rounded-lg rounded-tr-sm bg-wa-bubble px-3 py-2 text-sm text-wa-text">
                    {preview}
                    <p className="mt-1 text-right text-[10px] text-wa-muted">10:12 AM</p>
                  </div>
                </div>
              </div>
              <p className="flex items-start gap-2 rounded-lg bg-match-strong/60 p-3 text-sm text-match-strong-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />Only candidates who opted in to hear from employers are contacted. Anyone can reply STOP at any time.
              </p>
              <Button className="w-full" disabled={!reachable.length} onClick={send}><Send className="size-4" />Send to selected ({reachable.length})</Button>
            </>
          ) : null}
        </section>

        <section className="min-w-0 space-y-4">
          <div className="rounded-xl border border-border bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="min-w-0 font-semibold text-ink">{listTitle}</h2>
              <span className="flex items-center gap-1.5 text-xs font-medium text-match-strong-foreground"><span className="size-2 animate-pulse-dot rounded-full bg-emerald" />Running</span>
            </div>
            <div className="mt-4 grid grid-cols-4 divide-x divide-border text-center">
              {[
                { icon: Users, label: "Contacted", value: stats.contacted },
                { icon: Reply, label: "Replied", value: stats.replied },
                { icon: Star, label: "Interested", value: stats.interested },
                { icon: Trophy, label: "Hired", value: stats.hired },
              ].map((s) => (
                <div key={s.label} className="px-1">
                  <s.icon className="mx-auto size-5 text-muted-foreground" />
                  <p className="nums mt-2 text-2xl font-bold text-ink">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${stats.contacted ? (stats.replied / stats.contacted) * 100 : 0}%` }} />
            </div>
            <p className="nums mt-2 text-xs text-muted-foreground">{stats.replied} of {stats.contacted} replied · {stats.contacted ? Math.round((stats.replied / stats.contacted) * 100) : 0}% reply rate</p>
          </div>

          <div className="rounded-xl border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <h3 className="text-sm font-semibold text-ink">Candidates</h3>
              <Link to="/employer/messages" className="text-xs font-medium text-primary hover:underline">Open replies in Messages</Link>
            </div>
            <ul className="divide-y divide-border">
              {list.map((o) => (
                <li key={o.candidateId + o.campaign} className="flex items-center gap-3 px-5 py-3">
                  <Avatar className="size-9"><AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">{initialsOf(o.name)}</AvatarFallback></Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{o.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{o.reply ? `“${o.reply}”` : `Sent by ${channels.find((c) => c.value === o.channel)!.label.split(" (")[0]}`}</p>
                  </div>
                  <Select value={o.stage} onValueChange={(v) => setStage(o.candidateId, o.campaign, v as Stage)}>
                    <SelectTrigger aria-label={`Status for ${o.name}`} className={cn("h-7 w-auto shrink-0 gap-1 rounded-full border-0 px-2.5 text-xs font-semibold", stageClass[o.stage])}><SelectValue /></SelectTrigger>
                    <SelectContent>{STAGES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                  </Select>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
