import { useEffect, useRef, useState } from "react";
import { Mic, Square, RotateCcw, Play } from "lucide-react";
import { recordingTime, RECORD_COUNTDOWN } from "@/lib/interview-presentation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function pickMime(kind: "voice" | "video"): string {
  const candidates = kind === "video"
    ? ["video/webm;codecs=vp9,opus", "video/webm", "video/mp4"]
    : ["audio/webm", "audio/mp4"];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c)) ?? "";
}

/** Records one answer (voice or video) with a 2:00 auto-stop, playback, and one local retake. */
export function AnswerRecorder({ stream, kind, maxSeconds, retakes, saving, onUse }: {
  stream: MediaStream;
  kind: "voice" | "video";
  maxSeconds: number;
  retakes: number;
  saving: boolean;
  onUse: (blob: Blob, seconds: number) => void;
}) {
  const [phase, setPhase] = useState<"idle" | "countdown" | "recording" | "review">("idle");
  const [countdown, setCountdown] = useState(RECORD_COUNTDOWN);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const live = useRef(true);
  const urlRef = useRef<string | null>(null);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [retakesLeft, setRetakesLeft] = useState(retakes);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const blobRef = useRef<Blob | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const previewRef = useRef<HTMLVideoElement | null>(null);

  const stop = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
  };

  const start = () => {
    chunksRef.current = [];
    const mimeType = pickMime(kind);
    const rec = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      audioBitsPerSecond: 64000,
      ...(kind === "video" ? { videoBitsPerSecond: 800000 } : {}),
    });
    recorderRef.current = rec;
    rec.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
    rec.onstop = () => {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      const blob = new Blob(chunksRef.current, { type: rec.mimeType || (kind === "video" ? "video/webm" : "audio/webm") });
      blobRef.current = blob;
      if (!live.current) return;
      setBlobUrl((old) => { if (old) URL.revokeObjectURL(old); const url = URL.createObjectURL(blob); urlRef.current = url; return url; });
      setPhase("review");
    };
    rec.start();
    setSeconds(0);
    setPhase("recording");
    timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  };

  const beginCountdown = () => {
    setRecordError(null);
    setCountdown(RECORD_COUNTDOWN);
    setPhase("countdown");
    let left = RECORD_COUNTDOWN;
    countdownRef.current = setInterval(() => {
      left--;
      if (left > 0) setCountdown(left);
      else {
        if (countdownRef.current) clearInterval(countdownRef.current);
        countdownRef.current = null;
        try { start(); } catch { setPhase("idle"); setRecordError("Couldn't start recording. Please check your microphone and try again."); }
      }
    }, 1000);
  };

  // Auto-stop at the time limit.
  useEffect(() => {
    if (phase === "recording" && seconds >= maxSeconds) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds, phase, maxSeconds]);

  // Stop everything when leaving the page.
  useEffect(() => { live.current = true; return () => {
    live.current = false;
    if (countdownRef.current) clearInterval(countdownRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }; }, []);

  // Live camera preview while recording video.
  useEffect(() => {
    if (kind === "video" && phase === "recording" && previewRef.current) {
      previewRef.current.srcObject = stream;
      void previewRef.current.play().catch(() => {});
    }
  }, [kind, phase, stream]);

  const retake = () => {
    if (retakesLeft <= 0) return;
    setRetakesLeft((r) => r - 1);
    blobRef.current = null;
    setBlobUrl((old) => { if (old) URL.revokeObjectURL(old); return null; });
    setSeconds(0);
    setPhase("idle");
  };

  const clock = recordingTime(seconds, maxSeconds);
  return (
    <div className="space-y-4">
      {kind === "video" && phase === "recording" ? (
        <video ref={previewRef} muted playsInline className="aspect-video w-full rounded-xl border border-border bg-ink object-cover" />
      ) : null}
      {phase === "review" && blobUrl ? (
        kind === "video" ? (
          <video src={blobUrl} controls playsInline className="aspect-video w-full rounded-xl border border-border bg-ink object-cover" />
        ) : (
          <audio src={blobUrl} controls className="w-full" />
        )
      ) : null}

      {phase !== "review" ? <div className="sticky bottom-24 z-20 flex flex-col items-center gap-3 border-t border-border bg-background/95 py-5 backdrop-blur sm:static sm:border-0 sm:bg-transparent">
        <div className="relative flex size-36 items-center justify-center">
          {phase === "recording" ? <svg viewBox="0 0 144 144" className={cn("pointer-events-none absolute inset-0 size-36 -rotate-90 text-destructive", clock.urgent && "text-warning")} aria-hidden><circle cx="72" cy="72" r="67" fill="none" stroke="currentColor" strokeWidth="3" pathLength="100" strokeDasharray={`${(clock.remaining / maxSeconds) * 100} 100`} /></svg> : null}
          <Button variant={phase === "recording" ? "destructive" : "default"} className="size-28 rounded-full p-0" aria-label={phase === "recording" ? "Stop recording" : phase === "countdown" ? `Recording in ${countdown}` : "Tap to record"} disabled={saving || phase === "countdown"} onClick={phase === "recording" ? stop : beginCountdown}>
            {phase === "countdown" ? <span className="nums text-4xl" role="status">{countdown}</span> : phase === "recording" ? <Square className="size-7" /> : <Mic className="size-7" />}
          </Button>
        </div>
        <p className={cn("nums text-center text-xl font-semibold text-ink", phase === "recording" && clock.urgent && "text-warning")} role={phase === "recording" ? "timer" : "status"}>{phase === "recording" ? clock.label : phase === "countdown" ? "Get ready…" : "Tap to record"}</p>
        {phase === "recording" ? <p className="text-xs text-muted-foreground">Stop</p> : null}
      </div> : null}
      {recordError ? <p role="alert" className="text-sm text-destructive">{recordError}</p> : null}
      {saving ? <div role="status" className="space-y-2"><div role="progressbar" aria-label="Uploading answer" className="h-1.5 overflow-hidden rounded-full bg-primary/15"><div className="h-full w-2/3 animate-pulse rounded-full bg-primary motion-reduce:animate-none" /></div><p className="text-center text-xs text-muted-foreground">Uploading your answer…</p></div> : null}

      {phase === "review" ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button size="lg" className="h-14 flex-1 text-base" loading={saving} loadingText="Saving…" onClick={() => { if (blobRef.current) onUse(blobRef.current, seconds); }}>
            <Play className="size-5" aria-hidden />Use this answer
          </Button>
          <Button size="lg" variant="outline" className="h-14 flex-1 text-base" onClick={retake} disabled={saving || retakesLeft <= 0}>
            <RotateCcw className="size-5" aria-hidden />Record again ({retakesLeft} left)
          </Button>
        </div>
      ) : null}
    </div>
  );
}
