import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { PRESCREEN, type MediaMode, type PrescreenMode } from "@/config/prescreen";
import { FAIR_HIRING_NOTE, findFairHiringIssues } from "@/lib/fair-hiring";
import { prescreenInputSchema, saveJobPrescreen, suggestQuestions, type JobPrescreen, type PrescreenInput } from "@/lib/prescreen";

export function PrescreenSetup({ initial, jobId, hasApplicants }: { initial: JobPrescreen; jobId: string; hasApplicants: boolean }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<PrescreenInput>(() => ({ ...initial, media: initial.media }));
  const [replace, setReplace] = useState(false);
  const [removeQ, setRemoveQ] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(() => JSON.stringify({ ...initial, media: initial.media }));
  const changed = JSON.stringify(form) !== saved;
  const update = (patch: Partial<PrescreenInput>) => setForm(prev => ({ ...prev, ...patch }));
  const save = useMutation({
    mutationFn: (input: PrescreenInput) => saveJobPrescreen(jobId, input),
    onSuccess: async () => {
      setSaved(JSON.stringify(form));
      await Promise.all([qc.invalidateQueries({ queryKey: ["employer", "prescreen"] }), qc.invalidateQueries({ queryKey: ["public-prescreen", jobId] }), qc.invalidateQueries({ queryKey: ["employer"] })]);
      toast.success("Candidate screening saved");
    },
    onError: (e) => toast.error(e.message),
  });
  const suggest = useMutation({ mutationFn: () => suggestQuestions(jobId),
    onSuccess: (questions) => { toast.success("Questions suggested — edit them before saving"); update({ questions: questions.map(text => ({ text, required: true })) }); setErrors({}); },
    onError: (e) => toast.error(e.message),
  });
  const busy = save.isPending || suggest.isPending;
  const submit = () => {
    const result = prescreenInputSchema.safeParse({ ...form, questions: form.mode === "off" ? [] : form.questions });
    if (!result.success) {
      const next: Record<string, string> = {};
      result.error.issues.forEach(issue => { next[issue.path.join(".")] = issue.message; });
      setErrors(next); return;
    }
    setErrors({}); save.mutate(result.data);
  };
  const editQuestion = (index: number, patch: Partial<PrescreenInput["questions"][number]>) => setForm(prev => ({ ...prev, questions: prev.questions.map((q, i) => i === index ? { ...q, ...patch } : q) }));
  const move = (index: number, offset: number) => setForm(prev => {
    const questions = [...prev.questions]; const a = questions[index]; const b = questions[index + offset];
    if (!a || !b) return prev;
    questions[index] = b; questions[index + offset] = a; return { ...prev, questions };
  });

  return <div className="space-y-6">
    <fieldset disabled={busy} className="space-y-6 disabled:opacity-70">
      <div className="space-y-3">
        <Label>Type</Label>
        <RadioGroup value={form.mode} onValueChange={v => update({ mode: v as PrescreenMode })}>
          {([ ["off", "Off", null], ["written", "Written questions", "Every post"], ["ai", "AI interview (voice or video)", "Standard and Featured"] ] as const).map(([value, text, plan]) => <div key={value} className="flex flex-wrap items-center gap-2"><RadioGroupItem id={`type-${value}`} value={value} disabled={value === "ai" && initial.allowance === 0} /><Label htmlFor={`type-${value}`} className="font-normal">{text}</Label>{plan ? <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">{plan}</span> : null}</div>)}
        </RadioGroup>
        <p className="text-xs text-muted-foreground">Pick how applicants answer. Off means no screening for this job.</p>
        {initial.allowance === 0 ? <p className="text-xs text-muted-foreground">Included with Standard and Featured posts.</p> : null}
      </div>
      {form.mode === "ai" ? <div className="space-y-4">
        <div className="space-y-3"><Label>Answer type</Label><RadioGroup value={form.media} onValueChange={v => update({ media: v as MediaMode })}>{([ ["choose", "Let the candidate choose"], ["voice", "Voice only"], ["video", "Video only"] ] as const).map(([value, text]) => <div key={value} className="flex items-center gap-2"><RadioGroupItem id={`media-${value}`} value={value} /><Label htmlFor={`media-${value}`} className="font-normal">{text}</Label></div>)}</RadioGroup><p className="text-xs text-muted-foreground">Letting them choose gets more people to finish.</p></div>
        <div><div className="flex items-center gap-2"><Switch id="follow-ups" checked={form.follow_ups} onCheckedChange={v => update({ follow_ups: v })} /><Label htmlFor="follow-ups">Follow-up questions</Label></div><p className="mt-1 text-xs text-muted-foreground">Ask 1 short follow-up per answer, based on what they said.</p></div>
        <p className="nums text-sm text-muted-foreground">{initial.used} of {initial.allowance} interviews used on this post</p>
      </div> : null}
      {form.mode !== "off" ? <>
        <div><div className="flex items-center gap-2"><Switch id="ask-every" checked={form.required} onCheckedChange={v => update({ required: v })} /><Label htmlFor="ask-every">Ask every applicant</Label></div><p className="mt-1 text-xs text-muted-foreground">Applicants can still apply without it; you'll see 'Interview not done'.</p></div>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold text-ink">Questions</h2><p className="text-xs text-muted-foreground">Up to {PRESCREEN.maxQuestions} short, job-related questions. Mark the ones they must answer.</p></div><Button variant="outline" size="sm" onClick={() => form.questions.length ? setReplace(true) : suggest.mutate()} loading={suggest.isPending}><Sparkles className="size-4" />Suggest questions with AI</Button></div>
          {form.questions.map((q, i) => {
            const issues = findFairHiringIssues(q.text);
            return <div key={i} className="space-y-2 border-b border-border pb-4">
              <Label htmlFor={`question-${i}`}>Question {i + 1}</Label>
              <Textarea id={`question-${i}`} rows={3} maxLength={300} value={q.text} onChange={e => editQuestion(i, { text: e.target.value })} />
              <div className="flex flex-wrap items-center gap-2"><Checkbox id={`required-${i}`} checked={q.required} onCheckedChange={v => editQuestion(i, { required: v === true })} /><Label htmlFor={`required-${i}`} className="font-normal">Required</Label><span className="nums ml-auto text-xs text-muted-foreground">{q.text.length}/300</span><Button variant="ghost" size="icon" disabled={i === 0} aria-label={`Move question ${i + 1} up`} title="Move up" onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button><Button variant="ghost" size="icon" disabled={i === form.questions.length - 1} aria-label={`Move question ${i + 1} down`} title="Move down" onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button><Button variant="ghost" size="icon" aria-label={`Delete question ${i + 1}`} title="Delete question" onClick={() => setRemoveQ(i)}><Trash2 className="size-4" /></Button></div>
              {errors[`questions.${i}.text`] ? <p role="alert" className="text-xs text-destructive">Question {i + 1} must be 5–300 characters.</p> : null}
              {issues.length ? <div role="note" className="rounded-lg bg-featured/15 p-3 text-sm text-ink"><p>{FAIR_HIRING_NOTE}</p><div className="mt-2 flex flex-wrap gap-1">{issues.map(phrase => <mark key={phrase} className="rounded bg-featured/30 px-1 text-ink">{phrase}</mark>)}</div></div> : null}
            </div>;
          })}
          {errors["questions"] ? <p role="alert" className="text-sm text-destructive">{errors["questions"]}</p> : null}
          <Button variant="outline" size="sm" disabled={form.questions.length >= PRESCREEN.maxQuestions} onClick={() => update({ questions: [...form.questions, { text: "", required: true }] })}><Plus className="size-4" />Add question</Button>
        </div>
        <section className="border-t border-border pt-4"><h2 className="text-sm font-semibold text-ink">What applicants see</h2><p className="mt-1 text-sm text-muted-foreground">{form.mode === "written" ? "Written questions" : "AI interview"} · {form.questions.length} question{form.questions.length === 1 ? "" : "s"} · about {form.mode === "written" ? 5 : PRESCREEN.totalMinutes} minutes</p>{form.mode === "ai" ? <p className="mt-1 text-xs text-muted-foreground">{PRESCREEN.answerSeconds / 60} minutes per answer · {PRESCREEN.retakes} retake</p> : null}</section>
      </> : null}
    </fieldset>
    {hasApplicants && form.mode !== "off" ? <p className="text-sm text-muted-foreground">Applicants who are still waiting will also get an invite email.</p> : null}
    <Button onClick={submit} disabled={suggest.isPending || !changed} loading={save.isPending} loadingText="Saving…">Save</Button>{!changed ? <p className="text-xs text-muted-foreground">No changes to save.</p> : null}
    <AlertDialog open={replace} onOpenChange={setReplace}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Replace your questions?</AlertDialogTitle><AlertDialogDescription>Your current questions will be replaced by the suggested questions.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => suggest.mutate()}>Replace questions</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={removeQ !== null} onOpenChange={v => { if (!v) setRemoveQ(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove this question?</AlertDialogTitle><AlertDialogDescription>It's removed from the interview when you save.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (removeQ !== null) update({ questions: form.questions.filter((_, n) => n !== removeQ) }); setRemoveQ(null); }}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}