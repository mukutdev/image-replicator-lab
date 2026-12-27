import { useEffect, useState, type ReactNode } from "react";
import { track } from "@/lib/site-analytics";
import { ArrowLeft, ArrowRight, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { MAX_JOBS, draftResume, monthValueToTyped, typedMonthToValue, type DraftAnswers, type ResumeContent, RESUME_TONES, RESUME_DETAILS, toggleTone } from "@/lib/resume-builder";

export const PRIVACY_NOTE = "Leave out personal details like age, family or religion. Employers don't need them.";

/* ---------------- Guided questions ---------------- */

type GJob = DraftAnswers["jobs"][number];
const blankGJob = (): GJob => ({ title: "", company: "", location: "", start: "", end: "", current: false, notes: "" });

/** Guided questions -> AI resume. `guest`: signed-out visitor (C3) — the last step saves the answers and asks to sign up instead of writing. `initial`: answers kept from a guest visit. */
export function Guided({ onCancel, onDone, guest, initial }: { onCancel: () => void; onDone?: (c: ResumeContent, aiLeft?: number | null) => void; guest?: { onFinish: (a: DraftAnswers) => void }; initial?: DraftAnswers | null }) {
  const [step, setStep] = useState(initial ? 4 : 0);
  const [a, setA] = useState<DraftAnswers>(initial ?? { target_title: "", location: "", about: "", jobs: [blankGJob()], education: [{ school: "", degree: "", field: "", end: "" }], skills: "", languages: "", certifications: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Aron #35: warn once before writing a resume from (almost) nothing.
  const [warnedEmpty, setWarnedEmpty] = useState(false);
  const isEmpty = !a.jobs.some((j) => j.title.trim() || j.company.trim() || j.notes.trim()) && !a.education.some((e) => e.school.trim() || e.degree.trim()) && !a.skills.trim() && !a.certifications.trim() && !(a.extra ?? "").trim();
  const set = (p: Partial<DraftAnswers>) => setA((x) => ({ ...x, ...p }));
  const setJob = (i: number, p: Partial<GJob>) => set({ jobs: a.jobs.map((j, k) => (k === i ? { ...j, ...p } : j)) });
  // Aron Dec 9: start with the person; the job they want is asked last, next to the style choices.
  const steps = ["You", "Your work", "School", "Skills", "Job you want"];
  // Analytics: started once, then each step left forward (skips count too), then completed after the draft.
  useEffect(() => { track("resume_started", { guest: !!guest, source: "guided" }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const next = (skipped: boolean) => { track("resume_step_completed", { step: step + 1, step_name: steps[step], mode: skipped ? "skipped" : "filled", guest: !!guest }); setStep(step + 1); };

  const write = async () => {
    if (busy) return;
    if (isEmpty && !warnedEmpty) { setWarnedEmpty(true); return; }
    setBusy(true); setErr(null);
    try {
      const answers: DraftAnswers = {
        ...a,
        jobs: a.jobs.filter((j) => j.title.trim() || j.company.trim() || j.notes.trim()).map((j) => ({ ...j, end: j.current ? "" : j.end })),
        education: a.education.filter((e) => e.school.trim() || e.degree.trim()),
      };
      if (guest) { track("resume_completed", { guest: true, source: "guided" }); guest.onFinish(answers); return; }
      const r = await draftResume(answers);
      track("resume_completed", { guest: false, source: "guided" });
      const name = a.full_name?.trim();
      onDone?.(name ? { ...r.content, name } : r.content, r.ai_left);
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
            <h2 className="text-xl font-semibold text-ink">Let's start with you</h2>
            <Field label="Full name (optional)"><Input value={a.full_name ?? ""} onChange={(e) => set({ full_name: e.target.value })} placeholder={guest ? "e.g. Sarah Cohen" : "Leave empty to use the name on your account"} maxLength={100} autoComplete="name" /></Field>
            <Field label="City (optional)"><Input value={a.location} onChange={(e) => set({ location: e.target.value })} placeholder="e.g. Lakewood, NJ" maxLength={80} autoComplete="address-level2" /></Field>
          </>
        ) : null}
        {step === 1 ? (
          <>
            <h2 className="text-xl font-semibold text-ink">What work have you done before?</h2>
            <p className="-mt-2 text-sm text-muted-foreground">Paid or unpaid — anything counts. Newest first.</p>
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
                {i === 0 ? <p className="-mt-2 text-xs text-muted-foreground">{PRIVACY_NOTE}</p> : null}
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
            <h2 className="text-xl font-semibold text-ink">Skills, languages and certificates <span className="text-base font-normal text-muted-foreground">(optional)</span></h2>
            <Field label="Skills"><Textarea rows={2} value={a.skills} onChange={(e) => set({ skills: e.target.value })} placeholder="e.g. QuickBooks, customer service, scheduling" maxLength={1000} /></Field>
            <Field label="Languages"><Input value={a.languages} onChange={(e) => set({ languages: e.target.value })} placeholder="e.g. English, Yiddish" maxLength={300} /></Field>
            <Field label="Certificates"><Input value={a.certifications} onChange={(e) => set({ certifications: e.target.value })} placeholder="e.g. CPR, Food handler" maxLength={500} /></Field>
            <Field label="Anything else? (optional)"><Textarea rows={2} value={a.extra ?? ""} onChange={(e) => set({ extra: e.target.value })} placeholder="e.g. volunteer work, or a gap or career change you'd like explained briefly" maxLength={600} /></Field>
          </>
        ) : null}
        {step === 4 ? (
          <>
            <h2 className="text-xl font-semibold text-ink">What kind of work are you looking for?</h2>
            <Field label="Job title (optional)"><Input value={a.target_title} onChange={(e) => set({ target_title: e.target.value })} placeholder="e.g. Office manager" maxLength={120} /></Field>
            <p className="text-sm text-muted-foreground">{guest ? "Create a free account (just your email) and we'll turn your answers into a clear resume. Your answers are kept." : "We'll turn your answers into a clear resume. You can change anything afterwards. We'll save it to your account so you don't lose it."}</p>
            <div>
              <p className="text-sm font-medium text-ink">How should it sound? <span className="font-normal text-muted-foreground">(optional, pick up to 3)</span></p>
              <div className="mt-2 flex flex-wrap gap-2">
                {RESUME_TONES.map((t) => {
                  const on = !!a.tone?.includes(t.id);
                  return <Button key={t.id} type="button" size="sm" variant={on ? "default" : "outline"} aria-pressed={on} className="min-h-10 rounded-full" onClick={() => set({ tone: toggleTone(a.tone, t.id) })}>{t.label}</Button>;
                })}
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-ink">How much detail?</p>
              <div className="mt-2 inline-flex rounded-lg border border-border p-0.5" role="radiogroup" aria-label="How much detail">
                {RESUME_DETAILS.map((d) => {
                  const on = (a.detail ?? "balanced") === d.id;
                  return <button key={d.id} type="button" role="radio" aria-checked={on} className={`min-h-10 rounded-md px-4 text-sm font-medium ${on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-ink"}`} onClick={() => set({ detail: d.id })}>{d.label}</button>;
                })}
              </div>
            </div>
            {err ? <p className="text-sm text-destructive" role="alert">{err}</p> : null}
            {isEmpty && warnedEmpty ? <p className="rounded-lg border border-warning-dot/40 bg-warning-bg px-3 py-2 text-sm text-warning-fg" role="alert">You haven't added any work, school or skills yet, so the resume will be almost empty. <button type="button" className="font-semibold underline" onClick={() => setStep(1)}>Add your work</button>, or press the button again to continue anyway.</p> : null}
            <Button className="min-h-11" onClick={write} disabled={busy}><Sparkles className="size-4" />{guest ? "Create free account & write my resume" : "Write my resume"}</Button>
          </>
        ) : null}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
        <Button variant="ghost" className="min-h-11" onClick={() => (step === 0 ? onCancel() : setStep(step - 1))}><ArrowLeft className="size-4" />Back</Button>
        <div className="flex gap-2">
          {step < 4 ? <Button variant="ghost" className="min-h-11" onClick={() => { if (step === 1) set({ jobs: [blankGJob()] }); else if (step === 2) set({ education: [] }); next(true); }}>Skip</Button> : null}
          {step < 4 ? <Button className="min-h-11" onClick={() => next(false)}>Next<ArrowRight className="size-4" /></Button> : null}
        </div>
      </div>
    </div>
  );
}

export function Field({ label, error, children }: { label: string; error?: string | undefined; children: ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-sm">{label}</Label>{children}{error ? <p className="text-xs text-destructive">{error}</p> : null}</div>;
}

/**
 * Month and year typed as MM/YYYY (Aron Dec 9: the month picker is hard to use on phones). "03/2021" is saved as 2021-03;
 * anything else ("2021", "Summer 2019") is saved as typed, so existing dates are never changed.
 */
export function DateInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(() => monthValueToTyped(value));
  useEffect(() => { if (typedMonthToValue(text) !== value) setText(monthValueToTyped(value)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const type = (raw: string) => {
    // "03" typed -> "03/" so people only type numbers
    const t = /^\d{2}$/.test(raw) && raw.length > text.length ? `${raw}/` : raw;
    setText(t);
    onChange(typedMonthToValue(t));
  };
  return <Input value={text} onChange={(e) => type(e.target.value)} placeholder="MM/YYYY" maxLength={40} />;
}
