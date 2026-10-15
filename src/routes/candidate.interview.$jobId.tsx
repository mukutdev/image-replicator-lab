import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Mic, RotateCcw, Square, Video, Volume2, Loader2, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { employerJobs } from "@/mocks";
import { PRESCREEN } from "@/config/prescreen";
import { followUpFor, getJobPrescreen } from "@/lib/prescreen";

export const Route = createFileRoute("/candidate/interview/$jobId")({
  head: () => pageHead("Short interview", "Answer a few questions one at a time so employers get to know you."),
  component: InterviewPage,
});

type Step = "intro" | "device" | "question" | "done";
type Phase = "ready" | "recording" | "review" | "thinking" | "followup";
// Mock transcripts (no real speech-to-text yet) so the follow-up can refer to the answer.
const mockAnswers = ["I helped a family choose a dining set by asking how they host Shabbos meals", "I worked two years selling mattresses and bedroom furniture", "Sundays are fine and I can do two evenings a week", "I would apologize first and arrange a fast replacement", "I beat my monthly target three months in a row"];

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

function InterviewPage() {
  const { jobId } = Route.useParams();
  const job = employerJobs.find((j) => j.id === jobId) ?? employerJobs[0]!;
  const cfg = getJobPrescreen(job.id, job.title);
  const questions = cfg.questions.filter((q) => q.text.trim());
  const [step, setStep] = useState<Step>("intro");
  const [media, setMedia] = useState<"voice" | "video">(cfg.media === "voice" ? "voice" : "video");
  const [consent, setConsent] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [qi, setQi] = useState(0);

  useEffect(() => () => { stream?.getTracks().forEach((t) => t.stop()); }, [stream]);

  const askDevice = async () => {
    setDeviceError(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: media === "video" });
      setStream(s);
    } catch {
      setDeviceError("We couldn't reach your " + (media === "video" ? "camera or microphone" : "microphone") + ". Check your browser permissions, or continue in demo mode.");
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6 pb-10">
      {step === "intro" ? (
        <section className="space-y-5 rounded-xl border border-border bg-surface p-5 sm:p-6">
          <div>
            <p className="text-sm text-muted-foreground">{job.title}</p>
            <h1 className="mt-1 text-2xl font-bold text-ink">A short interview, about {PRESCREEN.totalMinutes} min</h1>
          </div>
          <ol className="space-y-2 text-sm text-ink">
            <li>1. You'll see {questions.length} questions, one at a time. Each is read aloud.</li>
            <li>2. Record your answer (up to {PRESCREEN.answerSeconds / 60} min). You can re-record once.</li>
            {cfg.followUps ? <li>3. After each answer, you may get one short follow-up question.</li> : null}
          </ol>
          {cfg.media === "choose" ? (
            <div className="grid grid-cols-2 gap-2">
              {(["voice", "video"] as const).map((m) => (
                <button key={m} type="button" aria-pressed={media === m} onClick={() => setMedia(m)} className={cn("flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium", media === m ? "border-primary bg-primary/5 text-ink" : "border-border text-muted-foreground")}>
                  {m === "voice" ? <Mic className="size-4" /> : <Video className="size-4" />}{m === "voice" ? "Voice only" : "Video"}
                </button>
              ))}
            </div>
          ) : <p className="text-sm text-muted-foreground">Mode: <b className="text-ink">{media === "voice" ? "Voice only" : "Video"}</b></p>}
          <label className="flex items-start gap-3 rounded-lg bg-background p-3 text-sm text-ink">
            <Checkbox className="mt-0.5" checked={consent} onCheckedChange={(v) => setConsent(!!v)} />
            I agree my answers are recorded, transcribed and summarized by AI for this employer. AI reviews what I say, not how I look or sound.
          </label>
          <Button size="lg" className="w-full" disabled={!consent} onClick={() => { setStep("device"); void askDevice(); }}>Continue</Button>
        </section>
      ) : null}

      {step === "device" ? (
        <section className="space-y-4 rounded-xl border border-border bg-surface p-5 sm:p-6">
          <h1 className="text-xl font-bold text-ink">Check your {media === "video" ? "camera and microphone" : "microphone"}</h1>
          {media === "video" ? <Preview stream={stream} /> : <Waveform active={!!stream} />}
          {deviceError ? <p className="text-sm text-destructive">{deviceError}</p> : stream ? <p className="text-sm text-match-strong-foreground">Looks good.</p> : <p className="text-sm text-muted-foreground">Allow access when your browser asks.</p>}
          <div className="flex gap-2">
            <Button variant="outline" onClick={askDevice}>Try again</Button>
            <Button className="flex-1" onClick={() => setStep("question")}>{stream ? "Start interview" : "Continue in demo mode"}</Button>
          </div>
        </section>
      ) : null}

      {step === "question" && questions[qi] ? (
        <QuestionScreen key={qi} index={qi} total={questions.length} text={questions[qi]!.text} media={media} stream={stream} followUps={cfg.followUps}
          onNext={() => (qi + 1 < questions.length ? setQi(qi + 1) : (setStep("done"), stream?.getTracks().forEach((t) => t.stop())))} />
      ) : null}

      {step === "done" ? (
        <section className="rounded-xl border border-border bg-surface p-6 text-center">
          <CheckCircle2 className="mx-auto size-12 text-match-strong-foreground" />
          <h1 className="mt-3 text-xl font-bold text-ink">All done. Thank you!</h1>
          <p className="mt-1 text-sm text-muted-foreground">Your answers were sent to the employer for {job.title}. We'll let you know if they reach out.</p>
          <Button asChild className="mt-5 w-full"><Link to="/candidate/applications">View my applications</Link></Button>
        </section>
      ) : null}
    </div>
  );
}

function QuestionScreen({ index, total, text, media, stream, followUps, onNext }: { index: number; total: number; text: string; media: "voice" | "video"; stream: MediaStream | null; followUps: boolean; onNext: () => void }) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [isFollow, setIsFollow] = useState(false);
  const [secs, setSecs] = useState(0);
  const [retakes, setRetakes] = useState(0);
  const [clip, setClip] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const follow = followUpFor(mockAnswers[index % mockAnswers.length]!);
  const shown = isFollow ? follow : text;

  useEffect(() => { speak(shown); return () => { if (typeof window !== "undefined") window.speechSynthesis?.cancel(); }; }, [shown]);
  useEffect(() => {
    if (phase !== "recording") return;
    const t = setInterval(() => setSecs((s) => { if (s + 1 >= PRESCREEN.answerSeconds) stop(); return s + 1; }), 1000);
    return () => clearInterval(t);
  });

  const start = () => {
    setSecs(0); setClip(null); setPhase("recording");
    if (stream && typeof MediaRecorder !== "undefined") {
      const chunks: Blob[] = [];
      const r = new MediaRecorder(stream);
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => setClip(URL.createObjectURL(new Blob(chunks, { type: r.mimeType })));
      r.start(); rec.current = r;
    }
  };
  function stop() { rec.current?.state === "recording" && rec.current.stop(); setPhase("review"); }
  const submit = () => {
    if (!isFollow && followUps) { setPhase("thinking"); setTimeout(() => { setIsFollow(true); setRetakes(0); setPhase("ready"); }, 2500); }
    else onNext();
  };
  const mm = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

  return (
    <section className="space-y-5">
      <div>
        <p className="nums text-sm font-medium text-muted-foreground">Question {index + 1} of {total}</p>
        <Progress className="mt-2 h-2" value={((index + (isFollow ? 0.5 : 0)) / total) * 100} />
      </div>
      <div key={shown} className="animate-in fade-in rounded-xl border border-border bg-surface p-5 duration-700 sm:p-6">
        {isFollow ? <span className="mb-2 inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">Follow-up</span> : null}
        {phase === "thinking" ? (
          <p className="flex items-center gap-2 text-lg text-muted-foreground"><Loader2 className="size-5 animate-spin" />Preparing a follow-up question…</p>
        ) : (
          <>
            <p className="text-xl font-semibold leading-snug text-ink sm:text-2xl">{shown}</p>
            <Button variant="ghost" size="sm" className="mt-3 -ml-2" onClick={() => speak(shown)}><Volume2 className="size-4" />Replay</Button>
          </>
        )}
      </div>

      {phase !== "thinking" ? (
        <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
          {phase === "review" && clip ? (
            media === "video" ? <video src={clip} controls className="aspect-video w-full rounded-lg bg-ink" /> : <audio src={clip} controls className="w-full" />
          ) : media === "video" ? <Preview stream={stream} /> : <Waveform active={phase === "recording"} />}
          {phase === "review" && !clip ? <p className="text-sm text-muted-foreground">Demo mode: recording preview not available.</p> : null}
          {phase === "recording" ? <p className="nums flex items-center gap-2 text-sm font-semibold text-destructive"><Circle className="size-3 fill-current" />Recording {mm} / {PRESCREEN.answerSeconds / 60}:00</p> : null}
          {phase === "ready" ? <Button size="lg" className="w-full" onClick={start}><Mic className="size-4" />Record answer</Button> : null}
          {phase === "recording" ? <Button size="lg" variant="outline" className="w-full" onClick={stop}><Square className="size-4" />Stop</Button> : null}
          {phase === "review" ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" disabled={retakes >= PRESCREEN.retakes} onClick={() => { setRetakes(retakes + 1); start(); }}><RotateCcw className="size-4" />Re-record{retakes >= PRESCREEN.retakes ? " (used)" : ""}</Button>
              <Button onClick={submit}>Submit</Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function Preview({ stream }: { stream: MediaStream | null }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream; }, [stream]);
  return stream ? <video ref={ref} autoPlay muted playsInline className="aspect-video w-full rounded-lg bg-ink object-cover" /> : <div className="flex aspect-video w-full items-center justify-center rounded-lg bg-muted text-sm text-muted-foreground"><Video className="mr-2 size-5" />Camera preview</div>;
}

function Waveform({ active }: { active: boolean }) {
  return (
    <div className="flex h-24 items-center justify-center gap-1 rounded-lg bg-background" aria-label={active ? "Listening" : "Microphone ready"}>
      {Array.from({ length: 24 }, (_, i) => (
        <span key={i} className={cn("w-1.5 rounded-full bg-primary", active ? "animate-pulse" : "opacity-40")} style={{ height: active ? `${20 + ((i * 37) % 60)}%` : "15%", animationDelay: `${(i % 6) * 120}ms` }} />
      ))}
    </div>
  );
}
