import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Briefcase, Check, Mic, Video, Volume2 } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/jobsanytime";
import { AnswerRecorder } from "@/components/candidate/AnswerRecorder";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { useFormDraft } from "@/hooks/use-form-draft";
import { PRESCREEN } from "@/config/prescreen";
import { pageHead } from "@/lib/seo";
import {
  firstPendingStep,
  getInterviewJob,
  getInterviewSession,
  myPrescreenQuery,
  requestFollowUp,
  saveMediaAnswer,
  saveWrittenAnswer,
  startPrescreen,
  submitPrescreen,
  uploadInterviewAnswer,
  type MyPrescreen,
  type PendingStep,
} from "@/lib/prescreen";

export const Route = createFileRoute("/candidate/interview/$sessionId")({
  head: () => pageHead("Short interview", "Answer a few short questions for the employer."),
  component: InterviewPage,
});

const DONE_STATUSES = new Set(["submitted", "processed", "failed"]);

function readAloud(text: string) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

function InterviewPage() {
  const { session } = Route.useRouteContext();
  const { sessionId } = Route.useParams();
  const sessionQ = useQuery({
    queryKey: ["candidate", "interview-session", session.userId, sessionId],
    queryFn: () => getInterviewSession(sessionId),
  });
  const s = sessionQ.data;
  const preQ = useQuery({ ...myPrescreenQuery(session.userId, s?.application_id ?? ""), enabled: !!s });
  const jobQ = useQuery({
    queryKey: ["candidate", "interview-job", s?.application_id],
    queryFn: () => getInterviewJob(s!.application_id),
    enabled: !!s,
  });

  if (sessionQ.isLoading || (s && preQ.isLoading)) {
    return <div className="mx-auto max-w-2xl space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-40 w-full" /><Skeleton className="h-14 w-full" /></div>;
  }
  const p = preQ.data;
  if (!s || !p || p.status === "none") {
    return (
      <EmptyState icon={Briefcase} title="Interview not found" description="This interview link doesn't match any of your applications."
        action={<Button asChild><Link to="/candidate/applications">Go to my applications</Link></Button>} />
    );
  }
  if (sessionQ.isError || preQ.isError) {
    return <p role="alert" className="mx-auto max-w-2xl rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">The interview couldn't be loaded. Please try again.</p>;
  }

  const company = jobQ.data?.company ?? "the employer";
  const title = jobQ.data?.title ?? "this job";

  if (DONE_STATUSES.has(p.status)) return <DoneScreen company={company} />;
  if (p.mode === "written") return <WrittenInterview sessionId={sessionId} p={p} company={company} title={title} userId={session.userId} />;
  if (p.status === "invited") return <AiIntro sessionId={sessionId} p={p} company={company} title={title} userId={session.userId} />;
  return <AiInterview sessionId={sessionId} p={p} company={company} title={title} userId={session.userId} />;
}

function DoneScreen({ company }: { company: string }) {
  return (
    <div className="mx-auto max-w-2xl py-10 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary"><Check className="size-7" aria-hidden /></span>
      <h1 className="mt-4 text-2xl font-bold text-ink">Thanks!</h1>
      <p className="mt-2 text-muted-foreground">{company} will review your answers. We'll email you with any update.</p>
      <Button asChild className="mt-6"><Link to="/candidate/applications">Back to my applications</Link></Button>
    </div>
  );
}

// ---------- Written mode ----------

function WrittenInterview({ sessionId, p, company, title, userId }: { sessionId: string; p: MyPrescreen; company: string; title: string; userId: string }) {
  const qc = useQueryClient();
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(p.answers.filter((a) => a.question_id && a.written_text).map((a) => [a.question_id as string, a.written_text as string])),
  );
  const draft = useFormDraft({
    storageKey: `ja:draft:interview:${sessionId}`,
    value: texts,
    onRestore: (v) => setTexts(v),
    onReset: () => setTexts({}),
  });
  const [err, setErr] = useState<string | null>(null);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const onChange = (questionId: string, value: string) => {
    setTexts((t) => ({ ...t, [questionId]: value }));
    clearTimeout(timers.current[questionId]);
    timers.current[questionId] = setTimeout(() => {
      void saveWrittenAnswer(sessionId, questionId, value.slice(0, 3000)).catch(() => {});
    }, 800);
  };

  const submit = useMutation({
    mutationFn: async () => {
      for (const q of p.questions) {
        const text = (texts[q.id] ?? "").trim();
        if (text) await saveWrittenAnswer(sessionId, q.id, text.slice(0, 3000));
      }
      await submitPrescreen(sessionId);
    },
    onSuccess: () => {
      draft.clear();
      void qc.invalidateQueries({ queryKey: ["candidate", "interview", userId] });
      void qc.invalidateQueries({ queryKey: ["candidate", "interview-session", userId] });
    },
    onError: (e) => setErr(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="A few short questions" description={`${company} · ${title}`} />
      <div className="space-y-5">
        {p.questions.map((q, i) => (
          <div key={q.id} className="rounded-xl border border-border bg-surface p-4">
            <Label htmlFor={`q-${q.id}`} className="text-base font-semibold text-ink">
              {i + 1}. {q.text} {q.required ? <span className="text-destructive">*</span> : <span className="text-sm font-normal text-muted-foreground">(optional)</span>}
            </Label>
            <textarea
              id={`q-${q.id}`}
              rows={4}
              maxLength={3000}
              value={texts[q.id] ?? ""}
              onChange={(e) => onChange(q.id, e.target.value)}
              className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/40"
              placeholder="Type your answer here"
            />
            <p className="nums mt-1 text-right text-xs text-muted-foreground">{(texts[q.id] ?? "").length}/3000</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground" role="status">{draft.status}</p>
      {err ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{err}</p> : null}
      <Button size="lg" className="h-14 w-full text-base" loading={submit.isPending} loadingText="Sending…" onClick={() => { setErr(null); submit.mutate(); }}>
        Submit answers
      </Button>
    </div>
  );
}

// ---------- AI interview: intro + device check ----------

type DeviceState = "idle" | "checking" | "ok" | "denied" | "unsupported";

function AiIntro({ sessionId, p, company, title, userId }: { sessionId: string; p: MyPrescreen; company: string; title: string; userId: string }) {
  const qc = useQueryClient();
  const [choice, setChoice] = useState<"voice" | "video">(p.media_choice === "video" ? "video" : "voice");
  const [consent, setConsent] = useState(false);
  const [device, setDevice] = useState<DeviceState>("idle");
  const [level, setLevel] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const stopDevices = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
  };
  useEffect(() => stopDevices, []);

  const checkDevices = async () => {
    if (typeof MediaRecorder === "undefined") { setDevice("unsupported"); return; }
    stopDevices();
    setDevice("checking");
    try {
      const stream = await navigator.mediaDevices.getUserMedia(
        choice === "video" ? { audio: true, video: { width: 640, height: 480 } } : { audio: true },
      );
      streamRef.current = stream;
      if (choice === "video" && videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => {});
      }
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!streamRef.current) return;
        analyser.getByteTimeDomainData(data);
        let max = 0;
        for (const v of data) max = Math.max(max, Math.abs(v - 128));
        setLevel(Math.min(1, max / 64));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
      setDevice("ok");
    } catch {
      setDevice("denied");
    }
  };

  const start = useMutation({
    mutationFn: () => startPrescreen(sessionId, choice, true),
    onSuccess: () => {
      stopDevices();
      void qc.invalidateQueries({ queryKey: ["candidate", "interview", userId] });
      void qc.invalidateQueries({ queryKey: ["candidate", "interview-session", userId] });
    },
    onError: (e) => setErr(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });

  if (p.full) {
    return (
      <div className="mx-auto max-w-2xl py-10 text-center">
        <h1 className="text-2xl font-bold text-ink">Interview spots are full right now</h1>
        <p className="mt-2 text-muted-foreground">Your application was still sent.</p>
        <Button asChild className="mt-6"><Link to="/candidate/applications">Back to my applications</Link></Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="A short interview" description={`${company} · ${title}`} />
      <div className="rounded-xl border border-border bg-surface p-5">
        <p className="text-ink">This takes about {PRESCREEN.totalMinutes} minutes: {p.question_count} {p.question_count === 1 ? "question" : "questions"}, up to 2 minutes each, with 1 retake per question.</p>
      </div>

      {p.media_choice === "choose" ? (
        <div className="space-y-2">
          <Label className="text-base font-semibold text-ink">How do you want to answer?</Label>
          <RadioGroup value={choice} onValueChange={(v) => { setChoice(v as "voice" | "video"); setDevice("idle"); stopDevices(); }} className="grid gap-2 sm:grid-cols-2">
            <Label htmlFor="m-voice" className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface p-4 has-checked:border-primary has-checked:bg-primary/5">
              <RadioGroupItem value="voice" id="m-voice" /><Mic className="size-5 text-primary" aria-hidden />Voice only
            </Label>
            <Label htmlFor="m-video" className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface p-4 has-checked:border-primary has-checked:bg-primary/5">
              <RadioGroupItem value="video" id="m-video" /><Video className="size-5 text-primary" aria-hidden />Video
            </Label>
          </RadioGroup>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          {choice === "video" ? <Video className="size-4" aria-hidden /> : <Mic className="size-4" aria-hidden />}
          This interview is {choice === "video" ? "on video" : "voice only"}.
        </p>
      )}

      <div className="space-y-3 rounded-xl border border-border bg-surface p-5">
        <p className="font-semibold text-ink">Check your {choice === "video" ? "camera and mic" : "mic"}</p>
        {device === "unsupported" ? (
          <p role="alert" className="text-sm text-destructive">Please use Chrome, Edge, Firefox or Safari on a phone or computer with a microphone.</p>
        ) : device === "denied" ? (
          <p role="alert" className="text-sm text-destructive">
            Your browser blocked the {choice === "video" ? "camera or mic" : "mic"}. Click the lock icon in the address bar, allow the {choice === "video" ? "camera and microphone" : "microphone"}, then try again.
          </p>
        ) : null}
        {device === "ok" ? (
          <div className="space-y-2">
            {choice === "video" ? <video ref={videoRef} muted playsInline className="aspect-video w-full rounded-lg border border-border bg-ink object-cover" /> : null}
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-label="Microphone level">
              <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.round(level * 100)}%` }} />
            </div>
            <p className="text-xs text-muted-foreground">Speak — the bar should move.</p>
          </div>
        ) : null}
        {device !== "ok" && device !== "unsupported" ? (
          <Button variant="outline" onClick={() => void checkDevices()} loading={device === "checking"} loadingText="Checking…">
            Check my {choice === "video" ? "camera and mic" : "mic"}
          </Button>
        ) : null}
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4 text-sm text-ink">
        <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5" />
        I agree that my answers are recorded and shared with {company} for this job. Recordings are deleted after {PRESCREEN.retentionDays} days.
      </label>

      {err ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{err}</p> : null}
      <Button size="lg" className="h-14 w-full text-base" disabled={!consent || device !== "ok"} loading={start.isPending} loadingText="Starting…" onClick={() => { setErr(null); start.mutate(); }}>
        Start interview
      </Button>
    </div>
  );
}

// ---------- AI interview: answering ----------

function AiInterview({ sessionId, p, company, title, userId }: { sessionId: string; p: MyPrescreen; company: string; title: string; userId: string }) {
  const qc = useQueryClient();
  const kind: "voice" | "video" = p.media === "video" ? "video" : "voice";
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [streamErr, setStreamErr] = useState(false);
  const [current, setCurrent] = useState<PendingStep | null>(() => firstPendingStep(p));
  const [saving, setSaving] = useState(false);
  const [waitingAi, setWaitingAi] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [pending, setPending] = useState<{ blob: Blob; seconds: number } | null>(null);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  // One camera/mic stream for the whole interview; stopped when leaving the page.
  useEffect(() => {
    let got: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices.getUserMedia(kind === "video" ? { audio: true, video: { width: 640, height: 480 } } : { audio: true })
      .then((s) => { if (cancelled) s.getTracks().forEach((t) => t.stop()); else { got = s; setStream(s); } })
      .catch(() => setStreamErr(true));
    return () => { cancelled = true; got?.getTracks().forEach((t) => t.stop()); };
  }, [kind]);

  const advance = (from: PendingStep) => {
    const next = from.questionIndex + 1;
    if (next >= p.questions.length) setCurrent(null);
    else {
      const q = p.questions[next];
      setCurrent({ questionIndex: next, questionId: q.id, required: q.required, prompt: q.text, followUpOf: null });
    }
  };

  const save = async (blob: Blob, seconds: number) => {
    if (!current) return;
    setSaving(true);
    setSaveErr(null);
    try {
      const path = await uploadInterviewAnswer(userId, sessionId, blob);
      const answerId = await saveMediaAnswer(sessionId, current.followUpOf ? null : current.questionId, current.followUpOf, path, seconds);
      if (!current.followUpOf && p.follow_ups) {
        setWaitingAi(true);
        const followUp = await requestFollowUp(answerId);
        setWaitingAi(false);
        if (followUp) {
          setCurrent({ ...current, prompt: followUp, followUpOf: answerId, required: true });
          setPending(null);
          return;
        }
      }
      setPending(null);
      advance(current);
    } catch (e) {
      setPending({ blob, seconds });
      setSaveErr(e instanceof Error ? e.message : "The upload failed. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const submit = useMutation({
    mutationFn: () => submitPrescreen(sessionId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["candidate", "interview", userId] });
      void qc.invalidateQueries({ queryKey: ["candidate", "interview-session", userId] });
    },
    onError: (e) => setSubmitErr(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });

  if (streamErr) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <PageHeader title="A short interview" description={`${company} · ${title}`} />
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Your browser blocked the {kind === "video" ? "camera or mic" : "mic"}. Click the lock icon in the address bar, allow the {kind === "video" ? "camera and microphone" : "microphone"}, then reload this page.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="A short interview" description={`${company} · ${title}`} />
      {current ? (
        <>
          <div className="space-y-2">
            <p className="nums text-sm text-muted-foreground">Question {current.questionIndex + 1} of {p.questions.length}</p>
            <Progress value={((current.questionIndex + (current.followUpOf ? 1 : 0)) / p.questions.length) * 100} />
          </div>
          <div className="rounded-xl border border-border bg-surface p-5">
            {current.followUpOf ? <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-primary">Follow-up question</p> : null}
            <p className="text-xl font-semibold leading-snug text-ink">{current.prompt}</p>
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => readAloud(current.prompt)}>
              <Volume2 className="size-4" aria-hidden />Read aloud
            </Button>
          </div>
          {waitingAi ? (
            <p className="py-6 text-center text-sm text-muted-foreground">One moment…</p>
          ) : stream ? (
            <AnswerRecorder
              key={`${current.questionId}-${current.followUpOf ?? "main"}`}
              stream={stream}
              kind={kind}
              maxSeconds={p.answer_seconds}
              retakes={p.retakes}
              saving={saving}
              onUse={(blob, seconds) => void save(blob, seconds)}
            />
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">Setting up your {kind === "video" ? "camera and mic" : "mic"}…</p>
          )}
          {saveErr ? (
            <div className="space-y-2">
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{saveErr}</p>
              {pending ? <Button variant="outline" onClick={() => void save(pending.blob, pending.seconds)} disabled={saving}>Retry</Button> : null}
            </div>
          ) : null}
          {!current.required && !current.followUpOf ? (
            <Button variant="ghost" className="w-full" onClick={() => advance(current)} disabled={saving}>Skip this question</Button>
          ) : null}
        </>
      ) : (
        <div className="space-y-4 text-center">
          <p className="text-ink">You've answered everything. Send your interview when you're ready.</p>
          {submitErr ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{submitErr}</p> : null}
          <Button size="lg" className="h-14 w-full text-base" loading={submit.isPending} loadingText="Sending…" onClick={() => { setSubmitErr(null); submit.mutate(); }}>
            Submit interview
          </Button>
        </div>
      )}
    </div>
  );
}
