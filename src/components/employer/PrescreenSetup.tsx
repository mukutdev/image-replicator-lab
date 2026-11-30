import { usePricing } from "@/config/plans";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Sparkles, Trash2, Ban, FileText, Mic, Video, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { ScreeningUsage } from "@/components/employer/ScreeningUsage";
import { PRESCREEN, type MediaMode, type PrescreenMode } from "@/config/prescreen";
import { FAIR_HIRING_NOTE, findFairHiringIssues } from "@/lib/fair-hiring";
import { prescreenInputSchema, saveJobPrescreen, suggestQuestions, type JobPrescreen, type PrescreenInput } from "@/lib/prescreen";

export function PrescreenSetup({ initial, jobId, hasApplicants }: { initial: JobPrescreen; jobId: string; hasApplicants: boolean }) {
  const pricing = usePricing();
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
        <div data-tour="screening-types" role="group" aria-label="Screening type" className="grid gap-3 sm:grid-cols-3">
          {([{ value: "off", title: "Off", plan: "", line: "Applications without extra questions.", icon: Ban }, { value: "written", title: "Written questions", plan: "Free on every post", line: "Applicants answer in their own words.", icon: FileText }, { value: "ai", title: "Voice/video interview", plan: `${pricing.posts.standard.name} & ${pricing.posts.featured.name}`, line: "Recorded answers with an AI summary.", icon: Mic }] as const).map(item => <Button key={item.value} variant="outline" aria-pressed={form.mode === item.value} disabled={item.value === "ai" && initial.allowance === 0} onClick={() => update({ mode: item.value as PrescreenMode })} className={`h-auto min-h-36 flex-col items-start gap-2 whitespace-normal p-4 text-left ${form.mode === item.value ? "border-primary bg-primary/5 ring-1 ring-primary" : ""}`}><item.icon className="size-5 text-primary" /><span className="font-semibold">{item.title}</span>{item.plan ? <span className="text-xs text-primary">{item.plan}</span> : null}<span className="text-xs font-normal text-muted-foreground">{item.line}</span></Button>)}
        </div>
        {initial.allowance === 0 ? <p className="text-xs text-muted-foreground">Voice/video is included with {pricing.posts.standard.name} and {pricing.posts.featured.name} posts.</p> : null}
      </div>
      {form.mode === "ai" ? <div className="space-y-3"><Label>Answer type</Label><div role="group" aria-label="Answer type" className="grid grid-cols-3 gap-2">{([{ value: "choose", title: "Let them choose", icon: Users }, { value: "voice", title: "Voice", icon: Mic }, { value: "video", title: "Video", icon: Video }] as const).map(item => <Button key={item.value} variant="outline" aria-pressed={form.media === item.value} onClick={() => update({ media: item.value as MediaMode })} className={`h-auto min-h-20 flex-col gap-2 whitespace-normal px-2 ${form.media === item.value ? "border-primary bg-primary/5 ring-1 ring-primary" : ""}`}><item.icon className="size-4" /><span className="text-xs">{item.title}</span></Button>)}</div><p className="text-xs text-muted-foreground">Letting them choose gets more people to finish.</p>{initial.allowance > 0 ? <ScreeningUsage jobId={jobId} p={initial} /> : <p className="nums text-sm text-muted-foreground">Voice/video interviews used: {initial.used} of {initial.allowance}</p>}</div> : null}
      {form.mode !== "off" ? <>
        <div className="space-y-4 rounded-lg border border-border p-4"><h2 className="text-sm font-semibold text-ink">Options</h2>
        {form.mode === "ai" ? <div><div className="flex items-center justify-between gap-3"><Label htmlFor="follow-ups">Follow-up questions</Label><Switch id="follow-ups" checked={form.follow_ups} onCheckedChange={v => update({ follow_ups: v })} /></div><p className="mt-1 text-xs text-muted-foreground">Ask 1 short follow-up per answer, based on what they said.</p></div> : null}
        <div><div className="flex items-center gap-2"><Switch id="ask-every" checked={form.required} onCheckedChange={v => update({ required: v })} /><Label htmlFor="ask-every">Ask every applicant</Label></div><p className="mt-1 text-xs text-muted-foreground">Applicants can still apply without it; you'll see 'Interview not done'.</p></div></div>
        <div data-tour="screening-questions" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold text-ink">Questions</h2><p className="text-xs text-muted-foreground">Up to {PRESCREEN.maxQuestions} short, job-related questions. Mark the ones they must answer.</p></div><Button variant="outline" size="sm" onClick={() => form.questions.length ? setReplace(true) : suggest.mutate()} loading={suggest.isPending}><Sparkles className="size-4" />Suggest questions with AI</Button></div>
          {form.questions.map((q, i) => {
            const issues = findFairHiringIssues(q.text);
            return <div key={i} className="space-y-2 rounded-lg border border-border bg-surface p-4">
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
    {form.mode === "ai" ? <p className="text-xs text-muted-foreground">Recordings are deleted automatically after 90 days. Transcripts and summaries stay.</p> : null}
    {hasApplicants && form.mode !== "off" ? <p className="text-sm text-muted-foreground">Applicants who are still waiting will also get an invite email.</p> : null}
    {changed ? <div className="sticky bottom-16 z-20 flex justify-start border-t border-border bg-surface p-3 lg:bottom-0 lg:justify-end"><Button className="min-h-11" onClick={submit} disabled={suggest.isPending} loading={save.isPending} loadingText="Saving…">Save changes</Button></div> : null}
    <AlertDialog open={replace} onOpenChange={setReplace}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Replace your questions?</AlertDialogTitle><AlertDialogDescription>Your current questions will be replaced by the suggested questions.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => suggest.mutate()}>Replace questions</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={removeQ !== null} onOpenChange={v => { if (!v) setRemoveQ(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove this question?</AlertDialogTitle><AlertDialogDescription>It's removed from the interview when you save.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (removeQ !== null) update({ questions: form.questions.filter((_, n) => n !== removeQ) }); setRemoveQ(null); }}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}