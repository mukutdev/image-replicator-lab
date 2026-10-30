import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, Mic, Plus, Sparkles, Trash2, Video, Wallet } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { employerJobs } from "@/mocks";
import { PRESCREEN, canStartInterview, overflowPrice, postAllowance, type MediaMode, type PrescreenMode } from "@/config/prescreen";
import { money, usePricing } from "@/config/plans";
import { getJobPrescreen, jobTier, saveJobPrescreen, suggestQuestions, usePrescreen, levelClass, type Evidence, type Interview, type JobPrescreen } from "@/lib/prescreen";

export const Route = createFileRoute("/employer/prescreening/$jobId")({
  validateSearch: (s: { tab?: unknown; candidate?: unknown }): { tab?: string; candidate?: string } => ({
    ...(typeof s.tab === "string" ? { tab: s.tab } : {}), ...(typeof s.candidate === "string" ? { candidate: s.candidate } : {}),
  }),
  head: () => pageHead("Prescreening", "Set up written questions or a step-by-step AI interview, and review candidates' answers."),
  component: PrescreeningPage,
});

const evClass: Record<Evidence, string> = { Strong: "text-match-strong-foreground", Partial: "text-ink", "Not shown": "text-muted-foreground" };
const opt = (on: boolean) => cn("rounded-lg border px-3 py-2.5 text-left text-sm", on ? "border-primary bg-primary/5 text-ink" : "border-border text-muted-foreground hover:text-ink");

function PrescreeningPage() {
  const { jobId } = Route.useParams();
  const { tab, candidate } = Route.useSearch();
  const job = employerJobs.find((j) => j.id === jobId) ?? employerJobs[0]!;
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link to="/employer/jobs" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-ink"><ArrowLeft className="size-4" />Your jobs</Link>
      <PageHeader title={`Prescreening · ${job.title}`} description="A short step-by-step interview. Candidates answer one question at a time." />
      <Tabs defaultValue={tab === "review" || candidate ? "review" : "setup"}>
        <TabsList><TabsTrigger value="setup">Setup</TabsTrigger><TabsTrigger value="review">Review</TabsTrigger></TabsList>
        <TabsContent value="setup" className="mt-4"><Setup jobId={job.id} title={job.title} /></TabsContent>
        <TabsContent value="review" className="mt-4"><Review jobId={job.id} initial={candidate} /></TabsContent>
      </Tabs>
    </div>
  );
}

function Setup({ jobId, title }: { jobId: string; title: string }) {
  usePricing();
  const tier = jobTier(jobId);
  const allowance = postAllowance(tier);
  const free = allowance === 0;
  const [p, setP] = useState<JobPrescreen>(() => { const x = getJobPrescreen(jobId, title); return free && x.mode === "ai" ? { ...x, mode: "written" } : x; });
  const set = (patch: Partial<JobPrescreen>) => setP({ ...p, ...patch });
  const over = p.used >= allowance;
  const paused = p.mode === "ai" && !canStartInterview(p.used, allowance, p.spent, p.spendLimit, p.media === "voice" ? "voice" : "video");
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="min-w-0 space-y-6 rounded-xl border border-border bg-surface p-5 sm:p-6">
        <div className="space-y-2">
          <Label>Prescreening</Label>
          <div className="grid gap-2 sm:grid-cols-3">
            {([["off", "Off", "No questions"], ["written", "Written questions", "Free"], ["ai", "AI interview", "Voice or video"]] as [PrescreenMode, string, string][]).map(([v, l, d]) => (
              <button key={v} type="button" aria-pressed={p.mode === v} disabled={free && v === "ai"} className={cn(opt(p.mode === v), "disabled:opacity-50")} onClick={() => set({ mode: v })}><span className="block font-semibold">{l}</span><span className="text-xs text-muted-foreground">{d}</span></button>
            ))}
          </div>
          {free ? (
            <div className="rounded-lg border border-featured bg-featured/10 p-3 text-sm text-ink">
              Free posts include written questions only. Upgrade to a Standard post to add voice or video interviews.
              <Button asChild size="sm" variant="outline" className="mt-2 block w-fit"><Link to="/employer/billing">Upgrade</Link></Button>
            </div>
          ) : null}
        </div>

        {p.mode !== "off" ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Questions <span className="nums text-muted-foreground">({p.questions.length} of {PRESCREEN.maxQuestions})</span></Label>
              <Button variant="outline" size="sm" onClick={() => set({ questions: suggestQuestions(title) })}><Sparkles className="size-4" />Suggest with AI</Button>
            </div>
            {p.questions.map((q, i) => (
              <div key={q.id} className="space-y-2 rounded-lg border border-border p-3">
                <div className="flex gap-2">
                  <span className="nums pt-2 text-sm text-muted-foreground">{i + 1}.</span>
                  <Input aria-label={`Question ${i + 1}`} value={q.text} maxLength={200} onChange={(e) => set({ questions: p.questions.map((x) => x.id === q.id ? { ...x, text: e.target.value } : x) })} />
                  <Button variant="ghost" size="icon" aria-label="Remove question" onClick={() => set({ questions: p.questions.filter((x) => x.id !== q.id) })}><Trash2 className="size-4" /></Button>
                </div>
                {p.mode === "written" ? (
                  <label className="flex items-center gap-2 pl-6 text-xs text-muted-foreground">
                    <Checkbox checked={!!q.dealbreaker} onCheckedChange={(v) => set({ questions: p.questions.map((x) => x.id === q.id ? { ...x, dealbreaker: !!v } : x) })} />Dealbreaker (yes/no answer)
                  </label>
                ) : null}
              </div>
            ))}
            <Button variant="ghost" size="sm" disabled={p.questions.length >= PRESCREEN.maxQuestions} onClick={() => set({ questions: [...p.questions, { id: `q${Date.now()}`, text: "" }] })}><Plus className="size-4" />Add question</Button>
          </div>
        ) : null}

        {p.mode === "ai" ? (
          <>
            <div className="space-y-2">
              <Label>Interview type</Label>
              <div className="grid gap-2 sm:grid-cols-3">
                {([["voice", "Voice"], ["video", "Video"], ["choose", "Candidate chooses"]] as [MediaMode, string][]).map(([v, l]) => (
                  <button key={v} type="button" aria-pressed={p.media === v} className={opt(p.media === v)} onClick={() => set({ media: v })}>{l}</button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>For candidates</Label>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" aria-pressed={!p.required} className={opt(!p.required)} onClick={() => set({ required: false })}>Optional</button>
                <button type="button" aria-pressed={p.required} className={opt(p.required)} onClick={() => set({ required: true })}>Required</button>
              </div>
              {p.required ? <p className="flex items-center gap-2 text-xs text-ink"><AlertTriangle className="size-4 text-featured" />Making it required may reduce applicants.</p> : null}
            </div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <Label htmlFor="fu" className="text-sm text-ink">AI follow-up question after each answer</Label>
                <p className="text-xs text-muted-foreground">1 follow-up per question · {PRESCREEN.answerSeconds / 60} min per answer · {PRESCREEN.totalMinutes} min total</p>
              </div>
              <Switch id="fu" checked={p.followUps} onCheckedChange={(v) => set({ followUps: v })} />
            </div>
          </>
        ) : null}
        <Button onClick={() => { saveJobPrescreen(jobId, p); toast.success("Prescreening saved"); }}>Save prescreening</Button>
      </section>

      {p.mode === "ai" ? (
        <aside className="space-y-4 rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center gap-2"><Wallet className="size-5 text-primary" /><h2 className="font-semibold text-ink">Interviews included</h2></div>
          <p className="nums text-2xl font-bold text-ink">{p.used} of {allowance} used</p>
          <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${Math.min(100, (p.used / Math.max(1, allowance)) * 100)}%` }} /></div>
          <p className="text-xs text-muted-foreground">Past the allowance: <Mic className="inline size-3.5" /> Voice {money(overflowPrice("voice"))} · <Video className="inline size-3.5" /> Video {money(overflowPrice("video"))} per interview</p>
          <div className="space-y-1.5">
            <Label htmlFor="limit">Spending limit past the allowance ($)</Label>
            <Input id="limit" inputMode="decimal" value={p.spendLimit ?? ""} placeholder="No limit" onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ""); set({ spendLimit: v ? Number(v) : null }); }} />
            <p className="nums text-xs text-muted-foreground">{money(p.spent)} spent past the allowance</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => set({ used: allowance })}>Demo: use up the allowance</Button>
          {paused ? <p className="rounded-lg bg-destructive/10 p-3 text-xs text-destructive">New interviews are paused: the spending limit is reached.</p> : over ? <p className="text-xs text-ink">Allowance used. New interviews are charged at the overflow price until your spending limit.</p> : <p className="text-xs text-muted-foreground">After the allowance, interviews are charged at the overflow price.</p>}
        </aside>
      ) : null}
    </div>
  );
}

function Review({ jobId, initial }: { jobId: string; initial?: string | undefined }) {
  const { interviews } = usePrescreen();
  const list = interviews.filter((i) => i.jobId === jobId);
  const [openId, setOpenId] = useState<string | null>(initial ?? null);
  const [pick, setPick] = useState<string[]>([]);
  const [compare, setCompare] = useState(false);
  const open = list.find((i) => i.id === openId);
  if (!list.length) return <p className="rounded-xl border border-border bg-surface p-6 text-sm text-muted-foreground">No completed interviews yet.</p>;
  if (compare) return <Compare items={list.filter((i) => pick.includes(i.id))} onBack={() => setCompare(false)} />;
  if (open) return <Detail iv={open} onBack={() => setOpenId(null)} />;
  return (
    <section className="rounded-xl border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-ink">Completed interviews</h2>
        <Button size="sm" variant="outline" disabled={pick.length < 2 || pick.length > 4} onClick={() => setCompare(true)}>Compare ({pick.length})</Button>
      </div>
      <ul className="divide-y divide-border">
        {list.map((iv) => (
          <li key={iv.id} className="flex items-center gap-3 px-4 py-3">
            <Checkbox aria-label={`Compare ${iv.candidate}`} checked={pick.includes(iv.id)} disabled={!pick.includes(iv.id) && pick.length >= 4} onCheckedChange={(v) => setPick(v ? [...pick, iv.id] : pick.filter((x) => x !== iv.id))} />
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpenId(iv.id)}>
              <span className="block font-semibold text-ink hover:text-primary">{iv.candidate}</span>
              <span className="block truncate text-xs text-muted-foreground">{iv.media === "voice" ? "Voice" : "Video"} · {iv.date} · {iv.summary}</span>
            </button>
            <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold", levelClass[iv.level])}>{iv.level}</span>
          </li>
        ))}
      </ul>
      <p className="px-4 py-3 text-xs text-muted-foreground">Select 2–4 candidates to compare.</p>
    </section>
  );
}

const Note = () => <p className="text-xs text-muted-foreground">AI-assisted summary. Hiring decisions are yours.</p>;

function Detail({ iv, onBack }: { iv: Interview; onBack: () => void }) {
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-4" />All interviews</Button>
      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold text-ink">{iv.candidate}</h2><span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", levelClass[iv.level])}>{iv.level}</span></div>
        <p className="mt-2 text-sm text-ink">{iv.summary}</p>
        <div className="mt-2"><Note /></div>
      </section>
      <section className="rounded-xl border border-border bg-surface p-5">
        <h3 className="mb-3 text-sm font-semibold text-ink">Scorecard</h3>
        <ul className="divide-y divide-border">
          {iv.scorecard.map((s) => (
            <li key={s.requirement} className="grid gap-1 py-2 text-sm sm:grid-cols-[180px_100px_1fr]">
              <span className="font-medium text-ink">{s.requirement}</span><span className={cn("font-semibold", evClass[s.evidence])}>{s.evidence}</span><span className="text-muted-foreground">{s.quote}</span>
            </li>
          ))}
        </ul>
      </section>
      {iv.answers.map((a, i) => (
        <section key={i} className="space-y-3 rounded-xl border border-border bg-surface p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Question {i + 1}</p>
          <p className="font-medium text-ink">{a.question}</p>
          <div className={cn("flex items-center justify-center rounded-lg bg-ink text-sm text-ink-foreground", iv.media === "video" ? "aspect-video" : "h-14")} role="img" aria-label="Recording (demo)">
            {iv.media === "video" ? <Video className="size-6" /> : <Mic className="size-5" />}<span className="ml-2 nums">▶ 1:12 (demo recording)</span>
          </div>
          <p className="text-sm text-ink">“{a.answer}”</p>
          <div className="rounded-lg bg-background p-3 text-sm">
            <p className="text-xs font-semibold text-primary">Follow-up</p>
            <p className="mt-1 text-ink">{a.followUp}</p>
            <p className="mt-1 text-muted-foreground">“{a.followUpAnswer}”</p>
          </div>
        </section>
      ))}
      <details className="rounded-xl border border-border bg-surface p-5 text-sm">
        <summary className="cursor-pointer font-semibold text-ink">Full transcript</summary>
        <div className="mt-3 space-y-2 text-muted-foreground">
          {iv.answers.flatMap((a, i) => [<p key={`q${i}`}><b className="text-ink">AI:</b> {a.question}</p>, <p key={`a${i}`}><b className="text-ink">{iv.candidate}:</b> {a.answer}</p>, <p key={`f${i}`}><b className="text-ink">AI:</b> {a.followUp}</p>, <p key={`r${i}`}><b className="text-ink">{iv.candidate}:</b> {a.followUpAnswer}</p>])}
        </div>
      </details>
    </div>
  );
}

function Compare({ items, onBack }: { items: Interview[]; onBack: () => void }) {
  const reqs = items[0]?.scorecard.map((s) => s.requirement) ?? [];
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-4" />All interviews</Button>
      {/* Desktop: requirements as rows, candidates as columns */}
      <div className="hidden overflow-hidden rounded-xl border border-border bg-surface md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-background"><tr><th className="px-4 py-2">Requirement</th>{items.map((i) => <th key={i.id} className="px-4 py-2"><span className="font-semibold text-ink">{i.candidate}</span> <span className={cn("ml-1 rounded-full px-2 py-0.5 text-[11px]", levelClass[i.level])}>{i.level}</span></th>)}</tr></thead>
          <tbody className="divide-y divide-border">
            {reqs.map((r) => <tr key={r}><td className="px-4 py-2 font-medium text-ink">{r}</td>{items.map((i) => { const s = i.scorecard.find((x) => x.requirement === r)!; return <td key={i.id} className={cn("px-4 py-2", evClass[s.evidence])}>{s.evidence}</td>; })}</tr>)}
            <tr><td className="px-4 py-2 font-medium text-ink">Summary</td>{items.map((i) => <td key={i.id} className="px-4 py-2 text-muted-foreground">{i.summary}</td>)}</tr>
          </tbody>
        </table>
      </div>
      {/* Phones: stacked cards */}
      <div className="space-y-3 md:hidden">
        {items.map((i) => (
          <section key={i.id} className="rounded-xl border border-border bg-surface p-4">
            <p className="font-semibold text-ink">{i.candidate} <span className={cn("ml-1 rounded-full px-2 py-0.5 text-[11px]", levelClass[i.level])}>{i.level}</span></p>
            <ul className="mt-2 space-y-1 text-sm">{i.scorecard.map((s) => <li key={s.requirement} className="flex justify-between gap-2"><span className="text-ink">{s.requirement}</span><span className={evClass[s.evidence]}>{s.evidence}</span></li>)}</ul>
            <p className="mt-2 text-sm text-muted-foreground">{i.summary}</p>
          </section>
        ))}
      </div>
      <Note />
    </div>
  );
}
