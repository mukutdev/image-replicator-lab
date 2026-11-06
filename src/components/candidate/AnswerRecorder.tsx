import { useEffect, useRef, useState } from "react";
import { Mic, Square, RotateCcw, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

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
  const [phase, setPhase] = useState<"idle" | "recording" | "review">("idle");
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
      setBlobUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(blob); });
      setPhase("review");
    };
    rec.start();
    setSeconds(0);
    setPhase("recording");
    timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  };

  // Auto-stop at the time limit.
  useEffect(() => {
    if (phase === "recording" && seconds >= maxSeconds) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds, phase, maxSeconds]);

  // Stop everything when leaving the page.
  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

      {phase === "idle" ? (
        <Button size="lg" className="h-14 w-full text-base" onClick={start} disabled={saving}>
          <Mic className="size-5" aria-hidden />Start recording
        </Button>
      ) : null}

      {phase === "recording" ? (
        <div className="space-y-3">
          <p className="nums text-center text-2xl font-semibold tabular-nums text-ink" role="timer">
            {fmtTime(seconds)} <span className="text-sm font-normal text-muted-foreground">/ {fmtTime(maxSeconds)}</span>
          </p>
          <Button size="lg" variant="outline" className="h-14 w-full text-base" onClick={stop}>
            <Square className="size-5" aria-hidden />Stop
          </Button>
        </div>
      ) : null}

      {phase === "review" ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button size="lg" className="h-14 flex-1 text-base" loading={saving} loadingText="Saving…" onClick={() => { if (blobRef.current) onUse(blobRef.current, seconds); }}>
            <Play className="size-5" aria-hidden />Use this answer
          </Button>
          <Button size="lg" variant="outline" className="h-14 flex-1 text-base" onClick={retake} disabled={saving || retakesLeft <= 0}>
            <RotateCcw className="size-5" aria-hidden />Retake ({retakesLeft} left)
          </Button>
        </div>
      ) : null}
    </div>
  );
}
