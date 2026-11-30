import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Download, Loader2, PenLine, Plus, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { PageContainer } from "@/components/app";
import { ResumeFileCard } from "@/components/candidate/ResumeFileCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ResumeStrengthCard } from "@/components/candidate/ResumePresentation";
import { ResumeDesignPicker } from "@/components/candidate/ResumeDesignPicker";
import { ResumePdfPreview } from "@/components/candidate/ResumePdfPreview";
import { ResumeBulletList, ResumeSectionNav } from "@/components/candidate/ResumeEditorControls";
import { Skeleton } from "@/components/ui/skeleton";
import { pageHead } from "@/lib/seo";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ResumeSuggestions, type Proposal } from "@/components/candidate/ResumeSuggestions";
import { applyPart, suggestionParts, tipTarget, type Decision } from "@/lib/resume-suggestions";
import { getMyCandidateProfile } from "@/lib/db/profiles";
import { builderStartMode, parseResumeStart, type ResumeStart } from "@/lib/resume-hub";
import {
  MAX_JOBS, MAX_LINKS, SUMMARY_MAX, charState, draftResume, emptyJob, emptySchool, exportResumePdf, formatRange, formatResumeDate,
  improveResume, isMonthValue, moveItem, resumeBuilderQuery, saveResume, startMode, type DraftAnswers, type ImproveTarget, type ResumeBuilder, type ResumeContent,
} from "@/lib/resume-builder";

export const Route = createFileRoute("/candidate/resume")({
  // ?start=upload|guided|edit comes from the Resume Hub; without it the page works as before.
  validateSearch: (search: Record<string, unknown>): { start?: ResumeStart } => {
    const start = parseResumeStart(search["start"]);
    return start ? { start } : {};
  },
  head: () => pageHead("Resume builder", "Write a clear resume with AI help, edit it and download it as a PDF."),
  component: ResumeBuilderPage,
});

const PRIVACY_NOTE = "Leave out personal details like age, family or religion. Employers don't need them.";

function ResumeBuilderPage() {
  const { session } = Route.useRouteContext();
  const userId = session?.userId;
  const navigate = useNavigate();
  // Read ?start= once, then drop it from the address so a refresh doesn't reopen the picker.
  const search = Route.useSearch();
  const [start] = useState<ResumeStart | undefined>(search.start);
  useEffect(() => { if (search.start) void navigate({ to: "/candidate/resume", search: {}, replace: true }); }, [search.start, navigate]);
  const q = useQuery(resumeBuilderQuery(userId));
  const hasResume = useQuery({ queryKey: ["resume-builder-has-resume", userId], enabled: !!userId, queryFn: async () => !!(await getMyCandidateProfile())?.resume_path });
  return (
    <PageContainer size="full" className="space-y-6">
      <PageHeader title="Resume" description="Upload your resume file, or build one with AI help." />
      {userId ? <ResumeFileCard userId={userId} autoOpen={start === "upload"} /> : null}
      {q.isError ? (
        <div className="rounded-xl border border-border bg-card p-6 text-center">
          <p className="font-medium text-ink">We couldn't load your resume.</p>
          <p className="mt-1 text-sm text-muted-foreground">{q.error.message}</p>
          <Button className="mt-4 min-h-11" onClick={() => q.refetch()} disabled={q.isFetching}>{q.isFetching ? <Loader2 className="size-4 animate-spin" /> : null}Retry</Button>
        </div>
      ) : !q.data || hasResume.isPending || !userId ? (
        <div className="grid gap-6 lg:grid-cols-2"><div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-32" /><Skeleton className="h-48" /></div><Skeleton className="h-[480px]" /></div>
      ) : (
        <Builder key={userId} initial={q.data} hasResume={!!hasResume.data || q.data.is_profile_resume} userId={userId} start={start} />
      )}
    </PageContainer>
  );
}

export function Builder({ initial, hasResume, userId, start }: { initial: ResumeBuilder; hasResume: boolean; userId: string; start?: ResumeStart | undefined }) {
  const first = startMode(initial);
  const [mode, setMode] = useState<"choose" | "guided" | "editor">(() => builderStartMode(first, start));
  const top = useRef<HTMLDivElement>(null);
  // Hub "Build" / "Edit" cards land on the builder itself, below the file card.
  useEffect(() => { if (start === "guided" || start === "edit") top.current?.scrollIntoView({ block: "start" }); }, [start]);
  const [content, setContent] = useState<ResumeContent>(initial.content);
  const [unsaved, setUnsaved] = useState(!initial.saved);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(initial.updated_at);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [meta, setMeta] = useState({ pdf_at: initial.pdf_at, is_profile_resume: initial.is_profile_resume });
  const qc = useQueryClient();

  const latest = useRef(content);
  const pending = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef<Promise<boolean> | null>(null);

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (inflight.current) await inflight.current;
    if (!pending.current) return true;
    pending.current = false;
    const sent = latest.current;
    setSaving(true);
    const p = saveResume(sent).then((r) => {
      setSavedAt(r.updated_at); setUnsaved(false); setSaveError(null);
      if (latest.current === sent) { latest.current = r.content; setContent(r.content); }
      qc.setQueryData(resumeBuilderQuery(userId).queryKey, (old: ResumeBuilder | undefined) => old ? { ...old, saved: true, content: r.content, updated_at: r.updated_at } : old);
      return true;
    }).catch((e: Error) => { pending.current = true; setSaveError(e.message); return false; }).finally(() => { setSaving(false); inflight.current = null; });
    inflight.current = p;
    return p;
  }, [qc, userId]);

  const update = useCallback((next: ResumeContent, opts?: { save?: boolean }) => {
    latest.current = next;
    setContent(next);
    if (opts?.save === false) { setUnsaved(true); return; }
    pending.current = true;
    setUnsaved(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, 1500);
  }, [flush]);

  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => { if (pending.current) { void flush(); e.preventDefault(); } };
    window.addEventListener("beforeunload", onLeave);
    return () => { window.removeEventListener("beforeunload", onLeave); if (pending.current) void flush(); };
  }, [flush]);

  if (mode === "choose") {
    return (
      <div ref={top} className="grid scroll-mt-24 gap-4 sm:grid-cols-2">
        <button type="button" onClick={() => setMode("guided")} className="rounded-xl border border-border bg-card p-6 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary">
          <Sparkles className="size-6 text-primary" />
          <p className="mt-3 text-lg font-semibold text-ink">Answer a few questions</p>
          <p className="mt-1 text-sm text-muted-foreground">Tell us about your work in your own words. AI writes your resume.</p>
        </button>
        <button type="button" onClick={() => setMode("editor")} className="rounded-xl border border-border bg-card p-6 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary">
          <PenLine className="size-6 text-primary" />
          <p className="mt-3 text-lg font-semibold text-ink">Start from blank</p>
          <p className="mt-1 text-sm text-muted-foreground">Fill in each section yourself. You can still use Improve later.</p>
        </button>
        <p className="text-xs text-muted-foreground sm:col-span-2">{PRIVACY_NOTE}</p>
      </div>
    );
  }
  if (mode === "guided") {
    return <div ref={top} className="scroll-mt-24"><Guided onCancel={() => setMode(first === "choose" ? "choose" : "editor")} onDone={(c, aiLeft) => { if (aiLeft != null) qc.setQueryData(resumeBuilderQuery(userId).queryKey, (old: ResumeBuilder | undefined) => old ? { ...old, ai_left: aiLeft } : old); update(c); void flush(); setMode("editor"); }} /></div>;
  }
  return (
    <div ref={top} className="scroll-mt-24">
    <Editor
      content={content} update={update} flush={flush} unsaved={unsaved} saving={saving} savedAt={savedAt} saveError={saveError}
      fromUpload={first === "upload" && !initial.saved} hasResume={hasResume} meta={meta} initialAiLeft={qc.getQueryData<ResumeBuilder>(resumeBuilderQuery(userId).queryKey)?.ai_left ?? initial.ai_left}
      onExported={(m) => { setMeta(m); void qc.invalidateQueries({ queryKey: resumeBuilderQuery(userId).queryKey }); void qc.invalidateQueries({ queryKey: ["resume-builder-has-resume", userId] }); }}
    />
    </div>
  );
}

/* ---------------- Guided questions ---------------- */

type GJob = DraftAnswers["jobs"][number];
const blankGJob = (): GJob => ({ title: "", company: "", location: "", start: "", end: "", current: false, notes: "" });

function Guided({ onCancel, onDone }: { onCancel: () => void; onDone: (c: ResumeContent, aiLeft?: number | null) => void }) {
  const [step, setStep] = useState(0);
  const [a, setA] = useState<DraftAnswers>({ target_title: "", location: "", about: "", jobs: [blankGJob()], education: [{ school: "", degree: "", field: "", end: "" }], skills: "", languages: "", certifications: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (p: Partial<DraftAnswers>) => setA((x) => ({ ...x, ...p }));
  const setJob = (i: number, p: Partial<GJob>) => set({ jobs: a.jobs.map((j, k) => (k === i ? { ...j, ...p } : j)) });
  const steps = ["Job you want", "Your jobs", "School", "Skills", "Write"];

  const write = async () => {
    if (busy) return;
    setBusy(true); setErr(null);
    try {
      const answers: DraftAnswers = {
        ...a,
        jobs: a.jobs.filter((j) => j.title.trim() || j.company.trim() || j.notes.trim()).map((j) => ({ ...j, end: j.current ? "" : j.end })),
        education: a.education.filter((e) => e.school.trim() || e.degree.trim()),
      };
      const r = await draftResume(answers);
      onDone(r.content, r.ai_left);
    } catch (e) { setErr((e as Error).message); toast.error((e as Error).message); } finally { setBusy(false); }
  };

  if (busy) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-border bg-card p-10 text-center" role="status" aria-live="polite">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="mt-4 text-lg font-semibold text-ink">Writing your resume… about 10 seconds</p>
        <p className="mt-1 text-sm text-muted-foreground">You can edit everything once it's ready.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-1.5" aria-label={`Step ${step + 1} of ${steps.length}`}>
          {steps.map((s, i) => <span key={s} className={`size-2.5 rounded-full ${i <= step ? "bg-primary" : "bg-muted"}`} />)}
        </div>
        <span className="text-xs text-muted-foreground">Step {step + 1} of {steps.length}</span>
      </div>

      <div className="mt-5 space-y-4">
        {step === 0 ? (
          <>
            <h2 className="text-xl font-semibold text-ink">What job do you want?</h2>
            <Field label="Job title"><Input value={a.target_title} onChange={(e) => set({ target_title: e.target.value })} placeholder="e.g. Office manager" maxLength={120} /></Field>
            <Field label="City"><Input value={a.location} onChange={(e) => set({ location: e.target.value })} placeholder="e.g. Lakewood, NJ" maxLength={80} /></Field>
            <Field label="Anything else about you? (optional)"><Textarea value={a.about} onChange={(e) => set({ about: e.target.value })} rows={3} maxLength={1000} placeholder="What you're good at, what you're looking for" /></Field>
          </>
        ) : null}
        {step === 1 ? (
          <>
            <h2 className="text-xl font-semibold text-ink">Your jobs, newest first</h2>
            {a.jobs.map((j, i) => (
              <div key={i} className="space-y-3 rounded-lg border border-border p-4">
                <div className="flex items-center justify-between"><p className="text-sm font-semibold text-ink">Job {i + 1}</p>
                  {a.jobs.length > 1 ? <Button variant="ghost" size="sm" className="min-h-11" onClick={() => set({ jobs: a.jobs.filter((_, k) => k !== i) })}><Trash2 className="size-4" />Remove</Button> : null}</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Job title"><Input value={j.title} onChange={(e) => setJob(i, { title: e.target.value })} maxLength={120} /></Field>
                  <Field label="Company"><Input value={j.company} onChange={(e) => setJob(i, { company: e.target.value })} maxLength={120} /></Field>
                  <Field label="City"><Input value={j.location} onChange={(e) => setJob(i, { location: e.target.value })} maxLength={80} /></Field>
                  <Field label="Started"><DateInput value={j.start} onChange={(v) => setJob(i, { start: v })} /></Field>
                  {!j.current ? <Field label="Ended"><DateInput value={j.end} onChange={(v) => setJob(i, { end: v })} /></Field> : null}
                  <label className="flex min-h-11 items-center gap-2 text-sm"><Switch checked={j.current} onCheckedChange={(v) => setJob(i, { current: v })} />I work here now</label>
                </div>
                <Field label="What did you do there? Just write it in your own words"><Textarea rows={3} value={j.notes} onChange={(e) => setJob(i, { notes: e.target.value })} maxLength={2000} /></Field>
              </div>
            ))}
            {a.jobs.length < MAX_JOBS ? <Button variant="outline" className="min-h-11" onClick={() => set({ jobs: [...a.jobs, blankGJob()] })}><Plus className="size-4" />Add another job</Button> : <p className="text-xs text-muted-foreground">You can add up to {MAX_JOBS} jobs.</p>}
          </>
        ) : null}
        {step === 2 ? (
          <>
            <h2 className="text-xl font-semibold text-ink">School or training <span className="text-base font-normal text-muted-foreground">(optional)</span></h2>
            {a.education.map((ed, i) => (
              <div key={i} className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-2">
                <Field label="School or program"><Input value={ed.school} onChange={(e) => set({ education: a.education.map((x, k) => (k === i ? { ...x, school: e.target.value } : x)) })} maxLength={120} /></Field>
                <Field label="Degree or certificate"><Input value={ed.degree} onChange={(e) => set({ education: a.education.map((x, k) => (k === i ? { ...x, degree: e.target.value } : x)) })} maxLength={120} /></Field>
                <Field label="Field of study"><Input value={ed.field} onChange={(e) => set({ education: a.education.map((x, k) => (k === i ? { ...x, field: e.target.value } : x)) })} maxLength={120} /></Field>
                <Field label="Finished (year)"><Input inputMode="numeric" value={ed.end} onChange={(e) => set({ education: a.education.map((x, k) => (k === i ? { ...x, end: e.target.value.replace(/\D/g, "").slice(0, 4) } : x)) })} placeholder="2020" /></Field>
              </div>
            ))}
            {a.education.length < 5 ? <Button variant="outline" className="min-h-11" onClick={() => set({ education: [...a.education, { school: "", degree: "", field: "", end: "" }] })}><Plus className="size-4" />Add another</Button> : null}
          </>
        ) : null}
        {step === 3 ? (
          <>
            <h2 className="text-xl font-semibold text-ink">Skills, languages and certificates</h2>
            <Field label="Skills"><Textarea rows={2} value={a.skills} onChange={(e) => set({ skills: e.target.value })} placeholder="e.g. QuickBooks, customer service, scheduling" maxLength={1000} /></Field>
            <Field label="Languages"><Input value={a.languages} onChange={(e) => set({ languages: e.target.value })} placeholder="e.g. English, Yiddish" maxLength={300} /></Field>
            <Field label="Certificates"><Input value={a.certifications} onChange={(e) => set({ certifications: e.target.value })} placeholder="e.g. CPR, Food handler" maxLength={500} /></Field>
          </>
        ) : null}
        {step === 4 ? (
          <>
            <h2 className="text-xl font-semibold text-ink">Ready to write your resume</h2>
            <p className="text-sm text-muted-foreground">We'll turn your answers into a clear resume. You can change anything afterwards. We'll save it to your account so you don't lose it.</p>
            {err ? <p className="text-sm text-destructive" role="alert">{err}</p> : null}
            <Button className="min-h-11" onClick={write} disabled={busy}><Sparkles className="size-4" />Write my resume</Button>
          </>
        ) : null}
        <p className="text-xs text-muted-foreground">{PRIVACY_NOTE}</p>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
        <Button variant="ghost" className="min-h-11" onClick={() => (step === 0 ? onCancel() : setStep(step - 1))}><ArrowLeft className="size-4" />Back</Button>
        <div className="flex gap-2">
          {step === 1 || step === 2 ? <Button variant="ghost" className="min-h-11" onClick={() => { if (step === 1) set({ jobs: [blankGJob()] }); else set({ education: [] }); setStep(step + 1); }}>Skip</Button> : null}
          {step < 4 ? <Button className="min-h-11" onClick={() => setStep(step + 1)}>Next<ArrowRight className="size-4" /></Button> : null}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Editor ---------------- */

function Editor({ content, update, flush, unsaved, saving, savedAt, saveError, fromUpload, hasResume, meta, onExported, initialAiLeft }: {
  content: ResumeContent; update: (c: ResumeContent, o?: { save?: boolean }) => void; flush: () => Promise<boolean>;
  unsaved: boolean; saving: boolean; savedAt: string | null; saveError: string | null; fromUpload: boolean; hasResume: boolean;
  meta: { pdf_at: string | null; is_profile_resume: boolean }; onExported: (m: { pdf_at: string | null; is_profile_resume: boolean }) => void; initialAiLeft: number | null;
}) {
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [improving, setImproving] = useState<string | null>(null);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [confirmClose, setConfirmClose] = useState(false);
  const [aiLeft, setAiLeft] = useState<number | null>(initialAiLeft);
  const scrollTo = useRef<string | null | undefined>(undefined);
  const [useAsProfile, setUseAsProfile] = useState(!hasResume);
  const [exporting, setExporting] = useState(false);
  const [dropped, setDropped] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [openJobs, setOpenJobs] = useState<Set<number>>(() => new Set(content.experience.length ? [0] : []));
  const [openSchools, setOpenSchools] = useState<Set<number>>(() => new Set(content.education.length ? [0] : []));
  useEffect(() => {
    const bar = toolbarRef.current; const wrapper = editorRef.current;
    if (!bar || !wrapper) return;
    const observe = new ResizeObserver(() => wrapper.style.setProperty("--resume-preview-top", `${64 + bar.offsetHeight + 16}px`));
    observe.observe(bar);
    const scroll = () => setScrolled(bar.getBoundingClientRect().top <= 65);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => { observe.disconnect(); window.removeEventListener("scroll", scroll); };
  }, []);
  const goTo = (id: string) => {
    setView("edit");
    if (id === "resume-experience") setOpenJobs(new Set(content.experience.map((_, i) => i)));
    window.setTimeout(() => { const section = document.getElementById(id); section?.dispatchEvent(new Event("resume-expand")); section?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" }); }, 50);
  };
  const toggle = (i: number, setter: typeof setOpenJobs) => setter((old) => { const next = new Set(old); if (next.has(i)) next.delete(i); else next.add(i); return next; });
  const c = content;
  const set = (p: Partial<ResumeContent>) => update({ ...c, ...p });
  const setJob = (i: number, p: Partial<ResumeContent["experience"][number]>) => set({ experience: c.experience.map((j, k) => (k === i ? { ...j, ...p } : j)) });
  const setSchool = (i: number, p: Partial<ResumeContent["education"][number]>) => set({ education: c.education.map((j, k) => (k === i ? { ...j, ...p } : j)) });

  const improve = async (target: ImproveTarget, index?: number) => {
    if (improving || proposal || aiLeft === 0) return;
    const key = `${target}:${index ?? ""}`;
    setImproving(key);
    try {
      const before = c;
      const r = await improveResume(target, before, index);
      if (r.ai_left != null) setAiLeft(r.ai_left);
      // Proposal only: nothing is applied or saved until accepted.
      setDecisions({});
      setProposal({ before, after: r.content, parts: suggestionParts(before, r.content, target, index), tips: r.tips, cached: r.cached });
    } catch (e) { toast.error((e as Error).message); } finally { setImproving(null); }
  };

  const undecidedKeys = proposal ? proposal.parts.filter((x) => x.changed && !decisions[x.key]).map((x) => x.key) : [];
  const decide = (key: string, d: Decision | null) => {
    if (!proposal) return;
    const prev = decisions[key];
    if (d === "accepted") update(applyPart(c, proposal.after, key));
    if (d === null && prev === "accepted") update(applyPart(c, proposal.before, key));
    setDecisions((m) => { const n = { ...m }; if (d) n[key] = d; else delete n[key]; return n; });
  };
  const acceptAll = () => {
    if (!proposal || !undecidedKeys.length) return;
    update(undecidedKeys.reduce((acc, k) => applyPart(acc, proposal.after, k), c));
    setDecisions((m) => ({ ...m, ...Object.fromEntries(undecidedKeys.map((k) => [k, "accepted" as const])) }));
  };
  const rejectAll = () => setDecisions((m) => ({ ...m, ...Object.fromEntries(undecidedKeys.map((k) => [k, "rejected" as const])) }));
  const finishClose = () => {
    setProposal(null); setDecisions({}); setConfirmClose(false);
    const target = scrollTo.current; scrollTo.current = undefined;
    if (target === undefined) return;
    setView("edit");
    window.setTimeout(() => {
      const el = target ? document.getElementById(target) : null;
      if (target?.startsWith("resume-job-")) setOpenJobs((old) => new Set([...old, Number(target.slice(11))]));
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); else window.scrollTo({ top: 0, behavior: "smooth" });
    }, 250);
  };
  const requestClose = () => { if (undecidedKeys.length) setConfirmClose(true); else finishClose(); };
  const previewContent = proposal ? undecidedKeys.reduce((acc, k) => applyPart(acc, proposal.after, k), c) : c;
  const highlight = new Set(undecidedKeys);

  const download = async () => {
    if (exporting) return;
    if (!c.name.trim()) { toast.error("Add your name before downloading."); return; }
    setExporting(true);
    try {
      const ok = await flush();
      if (!ok) { toast.error("Your latest changes couldn't be saved. Please try again."); return; }
      const r = await exportResumePdf(useAsProfile);
      if (r.ai_left != null) setAiLeft(r.ai_left);
      if (!r.url) { toast.info("Your PDF is ready. Click Download again if it didn't start."); } else { window.location.assign(r.url); }
      if (r.url) toast.success("Your resume is ready", r.is_profile_resume ? { description: "Employers you apply to will see this resume." } : undefined);
      setDropped(!!r.dropped_characters);
      onExported({ pdf_at: new Date().toISOString(), is_profile_resume: !!r.is_profile_resume });
    } catch (e) { toast.error((e as Error).message); } finally { setExporting(false); }
  };

  const ImproveBtn = ({ target, index, label = "Improve" }: { target: ImproveTarget; index?: number | undefined; label?: string }) => {
    const key = `${target}:${index ?? ""}`;
    const out = aiLeft === 0;
    const btn = (
      <Button type="button" variant={target === "all" ? "secondary" : "ghost"} size="sm" className="min-h-11 text-primary" disabled={!!improving || !!proposal || out} aria-busy={improving === key} onClick={() => improve(target, index)}>
        {improving === key ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}{label}
      </Button>
    );
    if (!out) return btn;
    return (
      <TooltipProvider><Tooltip><TooltipTrigger asChild><span tabIndex={0} className="inline-flex">{btn}</span></TooltipTrigger>
        <TooltipContent>You've used today's AI help. It's back tomorrow.</TooltipContent></Tooltip></TooltipProvider>
    );
  };

  const status = saving ? "Saving…" : saveError ? "Couldn't save" : savedAt && !unsaved ? `Saved ${new Date(savedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "Unsaved";

  return (
    <div ref={editorRef} className="resume-editor-root space-y-4">
      {fromUpload ? <p className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm text-ink">Your uploaded resume is filled in, review it.</p> : null}

      <div ref={toolbarRef} className="resume-toolbar" data-scrolled={scrolled}>
        <div className="resume-toolbar-inner flex flex-wrap items-center justify-between gap-2 xl:gap-4">
          <div className="resume-save-status flex min-w-0 flex-wrap items-center gap-2 text-xs xl:flex-1">
            <span className={saveError && !saving ? "text-destructive" : "text-muted-foreground"} aria-live="polite">{status}</span>
            {saveError && !saving ? <Button variant="link" className="min-h-11 px-1 text-destructive" onClick={() => void flush()}>· Retry</Button> : null}
            {aiLeft != null ? <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs font-medium text-ink"><Sparkles className="size-3" />{aiLeft} AI {aiLeft === 1 ? "use" : "uses"} left today</span> : null}
          </div>
          <div data-tour="resume-template" className="flex min-w-0"><ResumeDesignPicker content={c} onChange={set} /></div>
          <div className="resume-toolbar-actions flex flex-wrap items-center gap-2">
            <span data-tour="resume-improve" className="inline-flex"><ImproveBtn target="all" label="Improve whole resume" /></span>
            <div data-tour="resume-download" className="flex shrink-0">
              <Button className="min-h-11 rounded-r-none" onClick={download} disabled={exporting}>{exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}Download PDF</Button>
              <Popover><PopoverTrigger asChild><Button className="min-h-11 w-11 rounded-l-none border-l border-primary-foreground/30 px-0" aria-label="Download options" disabled={exporting}><ChevronDown /></Button></PopoverTrigger>
                <PopoverContent align="end" className="w-80 max-w-[calc(100vw-32px)] rounded-xl">
                  <label className="flex items-center justify-between gap-3 text-sm font-medium"><span>Use as my resume when I apply</span><Switch checked={useAsProfile} onCheckedChange={setUseAsProfile} /></label>
                  <p className="mt-2 text-xs text-muted-foreground">Employers you apply to will see this resume.</p>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>
      </div>
      {meta.is_profile_resume || meta.pdf_at ? <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{meta.is_profile_resume ? <span className="rounded-full bg-primary/10 px-2 py-1 font-medium text-primary">Current resume</span> : null}{meta.pdf_at ? <span>Last downloaded {new Date(meta.pdf_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span> : null}</div> : null}

      {dropped ? <p className="rounded-lg border border-border bg-muted p-3 text-sm text-ink">Some letters (like Hebrew) can't be printed in the PDF and were left out. Please write those parts in English.</p> : null}

      <ResumeSuggestions proposal={proposal} decisions={decisions} onDecide={decide} onAcceptAll={acceptAll} onRejectAll={rejectAll} onRequestClose={requestClose}
        onGoTo={(tip) => { scrollTo.current = tipTarget(tip, c); requestClose(); }} />
      <AlertDialog open={confirmClose} onOpenChange={(o) => { if (!o) { setConfirmClose(false); scrollTo.current = undefined; } }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Keep the remaining suggestions?</AlertDialogTitle>
            <AlertDialogDescription>{undecidedKeys.length} {undecidedKeys.length === 1 ? "suggestion hasn't" : "suggestions haven't"} been accepted or rejected yet.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11" onClick={(e) => { e.preventDefault(); finishClose(); }}>Discard them</AlertDialogCancel>
            <AlertDialogAction className="min-h-11" onClick={() => { acceptAll(); finishClose(); }}>Accept them</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex rounded-lg border border-border bg-surface p-1 lg:hidden" role="tablist" aria-label="Resume view">
        {(["edit", "preview"] as const).map((v) => <Button variant="ghost" key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`min-h-11 flex-1 rounded-md text-sm font-medium ${view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{v === "edit" ? "Edit" : "Preview"}</Button>)}
      </div>

      <div className="resume-editor-layout">
        <div className={`min-w-0 space-y-4 ${view === "preview" ? "hidden lg:block" : ""}`}>
          <div data-tour="resume-sections"><ResumeSectionNav content={c} onGoTo={goTo} /></div>
          <ResumeStrengthCard content={c} onGoTo={goTo} />
          <Section id="resume-contact" title="Contact" action={<ImproveBtn target="headline" />}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name *" error={!c.name.trim() ? "Name is required" : undefined}><Input value={c.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} aria-required /></Field>
              <Field label="Headline"><Input value={c.headline} onChange={(e) => set({ headline: e.target.value })} maxLength={160} placeholder="e.g. Experienced bookkeeper" /></Field>
              <Field label="Email"><Input type="email" value={c.email} onChange={(e) => set({ email: e.target.value })} maxLength={120} /></Field>
              <Field label="Phone"><Input type="tel" inputMode="tel" value={c.phone} onChange={(e) => set({ phone: e.target.value })} maxLength={30} /></Field>
              <Field label="City"><Input value={c.location} onChange={(e) => set({ location: e.target.value })} maxLength={80} /></Field>
            </div>
            <div className="mt-3 space-y-2">
              <Label>Links (up to {MAX_LINKS})</Label>
              {c.links.map((l, i) => (
                <div key={i} className="flex gap-2"><Input value={l} onChange={(e) => set({ links: c.links.map((x, k) => (k === i ? e.target.value : x)) })} placeholder="linkedin.com/in/…" maxLength={200} />
                  <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Remove link" onClick={() => set({ links: c.links.filter((_, k) => k !== i) })}><Trash2 className="size-4" /></Button></div>
              ))}
              {c.links.length < MAX_LINKS ? <Button variant="outline" size="sm" className="min-h-11" onClick={() => set({ links: [...c.links, ""] })}><Plus className="size-4" />Add link</Button> : null}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{PRIVACY_NOTE}</p>
          </Section>

          <Section id="resume-summary" title="Summary" action={<ImproveBtn target="summary" />}>
            <Textarea rows={5} value={c.summary} onChange={(e) => set({ summary: e.target.value })} maxLength={SUMMARY_MAX + 200} placeholder="Two or three sentences about your experience and what you're good at." />
            <Counter len={c.summary.length} max={SUMMARY_MAX} />
          </Section>

          <Section id="resume-experience" title="Experience" action={c.experience.length < MAX_JOBS ? <Button variant="ghost" size="sm" className="min-h-11" onClick={() => { setOpenJobs((old) => new Set([...old, c.experience.length])); set({ experience: [...c.experience, emptyJob()] }); }}><Plus className="size-4" />Add job</Button> : null}>
            {c.experience.length === 0 ? <p className="text-sm text-muted-foreground">No jobs yet. Add your most recent job first.</p> : null}
            <div className="space-y-4">
              {c.experience.map((j, i) => (
                <div key={i} id={`resume-job-${i}`} className="resume-section p-3">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <Button variant="ghost" className="h-auto min-h-11 min-w-0 flex-1 justify-start px-0 text-left" aria-expanded={openJobs.has(i)} aria-controls={`job-fields-${i}`} onClick={() => toggle(i, setOpenJobs)}><ChevronDown className={openJobs.has(i) ? "rotate-180" : ""} /><span className="min-w-0"><span className="block text-sm font-semibold text-ink">{j.title || `Job ${i + 1}`}</span><span className="block text-xs font-normal text-muted-foreground">{[j.company, formatRange(j.start, j.end, j.current)].filter(Boolean).join(" · ")}</span></span></Button>
                    <div className="flex flex-wrap items-center">
                      <ImproveBtn target="experience" index={i} />
                      <Button variant="ghost" size="icon" className="size-11" aria-label="Move up" disabled={i === 0} onClick={() => { setOpenJobs(new Set([i - 1])); set({ experience: moveItem(c.experience, i, i - 1) }); }}><ArrowUp className="size-4" /></Button>
                      <Button variant="ghost" size="icon" className="size-11" aria-label="Move down" disabled={i === c.experience.length - 1} onClick={() => { setOpenJobs(new Set([i + 1])); set({ experience: moveItem(c.experience, i, i + 1) }); }}><ArrowDown className="size-4" /></Button>
                      <Button variant="ghost" size="icon" className="size-11" aria-label="Remove job" onClick={() => { setOpenJobs(new Set()); set({ experience: c.experience.filter((_, k) => k !== i) }); }}><Trash2 className="size-4" /></Button>
                    </div>
                  </div>
                  {openJobs.has(i) ? <div id={`job-fields-${i}`} className="mt-3 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Job title"><Input value={j.title} onChange={(e) => setJob(i, { title: e.target.value })} maxLength={120} /></Field>
                    <Field label="Company"><Input value={j.company} onChange={(e) => setJob(i, { company: e.target.value })} maxLength={120} /></Field>
                    <Field label="City"><Input value={j.location} onChange={(e) => setJob(i, { location: e.target.value })} maxLength={80} /></Field>
                    <Field label="Started"><DateInput value={j.start} onChange={(v) => setJob(i, { start: v })} /></Field>
                    {!j.current ? <Field label="Ended"><DateInput value={j.end} onChange={(v) => setJob(i, { end: v })} /></Field> : null}
                    <label className="flex min-h-11 items-center gap-2 text-sm"><Switch checked={j.current} onCheckedChange={(v) => setJob(i, { current: v, end: v ? "" : j.end })} />I work here now</label>
                  </div>
                  <div className="space-y-2">
                    <Label>What you did</Label>
                    <ResumeBulletList bullets={j.bullets} onChange={(bullets) => setJob(i, { bullets })} />
                    <Button variant="outline" size="sm" className="min-h-11" onClick={() => setJob(i, { bullets: [...j.bullets, ""] })}><Plus className="size-4" />Add line</Button>
                  </div>
                  </div> : null}
                </div>
              ))}
            </div>
          </Section>

          <Section id="resume-education" title="Education" action={<Button variant="ghost" size="sm" className="min-h-11" onClick={() => { setOpenSchools((old) => new Set([...old, c.education.length])); set({ education: [...c.education, emptySchool()] }); }}><Plus className="size-4" />Add school</Button>}>
            {c.education.length === 0 ? <p className="text-sm text-muted-foreground">Optional. Add a school, course or training.</p> : null}
            <div className="space-y-3">
              {c.education.map((ed, i) => (
                <div key={i} className="rounded-xl border border-border p-3">
                  <Button variant="ghost" className="h-auto min-h-11 w-full justify-start px-0 text-left" aria-expanded={openSchools.has(i)} aria-controls={`school-fields-${i}`} onClick={() => toggle(i, setOpenSchools)}><ChevronDown className={openSchools.has(i) ? "rotate-180" : ""} /><span><span className="block font-semibold">{ed.school || `School ${i + 1}`}</span><span className="block text-xs font-normal text-muted-foreground">{[ed.degree, formatRange(ed.start, ed.end, false)].filter(Boolean).join(" · ")}</span></span></Button>
                  {openSchools.has(i) ? <div id={`school-fields-${i}`} className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="School or program"><Input value={ed.school} onChange={(e) => setSchool(i, { school: e.target.value })} maxLength={120} /></Field>
                  <Field label="Degree or certificate"><Input value={ed.degree} onChange={(e) => setSchool(i, { degree: e.target.value })} maxLength={120} /></Field>
                  <Field label="Field"><Input value={ed.field} onChange={(e) => setSchool(i, { field: e.target.value })} maxLength={120} /></Field>
                  <Field label="Started"><DateInput value={ed.start} onChange={(v) => setSchool(i, { start: v })} /></Field>
                  <Field label="Ended"><DateInput value={ed.end} onChange={(v) => setSchool(i, { end: v })} /></Field>
                  <div className="sm:col-span-2"><Button variant="ghost" size="sm" className="min-h-11" onClick={() => { setOpenSchools(new Set()); set({ education: c.education.filter((_, k) => k !== i) }); }}><Trash2 className="size-4" />Remove</Button></div>
                  </div> : null}
                </div>
              ))}
            </div>
          </Section>

          <Section id="resume-skills" title="Skills" action={<ImproveBtn target="skills" />}><Chips values={c.skills} onChange={(v) => set({ skills: v })} placeholder="Type a skill and press Enter" /></Section>
          <Section id="resume-languages" title="Languages"><Chips values={c.languages} onChange={(v) => set({ languages: v })} placeholder="e.g. Yiddish" /></Section>
          <Section id="resume-certifications" title="Certifications"><Chips values={c.certifications} onChange={(v) => set({ certifications: v })} placeholder="e.g. CPR" /></Section>
        </div>

        <div className={`resume-preview-column min-w-0 ${view === "edit" ? "hidden lg:block" : ""}`}>
          <ResumePdfPreview content={c} proposalContent={previewContent} highlight={highlight} onDropped={setDropped} />
        </div>
      </div>
    </div>
  );
}

function Section({ id, title, action, children }: { id?: string; title: string; action?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { const el = ref.current; if (!el) return; const expand = () => setOpen(true); el.addEventListener("resume-expand", expand); return () => el.removeEventListener("resume-expand", expand); }, []);
  return (
    <section ref={ref} id={id} className="resume-section p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><Button variant="ghost" className="min-h-11 justify-start px-0" aria-expanded={open} aria-controls={`${id}-fields`} onClick={() => setOpen(!open)}><ChevronDown className={open ? "rotate-180" : ""} /><span className="font-semibold text-ink">{title}</span></Button>{action}</div>
      <div id={`${id}-fields`} className={open ? "mt-3" : "hidden"}>{children}</div>
    </section>
  );
}

function Field({ label, error, children }: { label: string; error?: string | undefined; children: ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-sm">{label}</Label>{children}{error ? <p className="text-xs text-destructive">{error}</p> : null}</div>;
}

function Counter({ len, max }: { len: number; max: number }) {
  const s = charState(len, max);
  return <p className={`mt-1 text-right text-xs ${s === "over" ? "text-destructive" : s === "near" ? "text-warning" : "text-muted-foreground"}`}>{len.toLocaleString()} / {max.toLocaleString()}</p>;
}

function Chips({ values, onChange, placeholder }: { values: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const parts = draft.split(",").map((s) => s.trim()).filter(Boolean).filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()));
    if (parts.length) onChange([...values, ...parts]);
    setDraft("");
  };
  return (
    <div>
      {values.length ? <div className="mb-2 flex flex-wrap gap-1.5">{values.map((v, i) => (
        <span key={`${v}-${i}`} className="inline-flex items-center gap-0.5 rounded-full bg-primary/10 py-0.5 pl-2.5 pr-0.5 text-xs text-ink">{v}
          <button type="button" aria-label={`Remove ${v}`} className="flex size-5 min-h-0! items-center justify-center rounded-full hover:bg-primary/20" onClick={() => onChange(values.filter((_, k) => k !== i))}><X className="size-3" /></button></span>
      ))}</div> : null}
      <div className="flex gap-2">
        <Input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } }} onBlur={add} placeholder={placeholder} maxLength={80} />
        <Button type="button" variant="outline" className="min-h-11 shrink-0" onClick={add} disabled={!draft.trim()}>Add</Button>
      </div>
    </div>
  );
}

/** Month picker for "YYYY-MM"/empty; free text for anything else so existing dates are never changed. */
function DateInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const text = !!value && !isMonthValue(value);
  if (!text) return <Input type="month" value={value} onChange={(e) => onChange(e.target.value)} />;
  return (
    <div>
      <Input value={value} onChange={(e) => onChange(e.target.value)} maxLength={40} />
      <Button type="button" variant="link" className="h-auto min-h-11 px-0 text-xs" onClick={() => { onChange(""); }}>Pick a month instead</Button>
    </div>
  );
}
