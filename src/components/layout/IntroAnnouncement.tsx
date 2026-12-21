import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CirclePlay, Play, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { dismissIntro, introDismissed, introPublicPath } from "@/lib/intro-announcement";

export function IntroAnnouncement({ pathname }: { pathname: string }) {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(true);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    try {
      setVisible(!introDismissed(window.localStorage, Date.now()));
    } catch {
      setVisible(true);
    }
  }, []);

  const changeOpen = (next: boolean) => {
    if (!next && video.current) {
      video.current.pause();
      video.current.currentTime = 0;
    }
    if (next) {
      setFailed(false);
      setProgress(0);
    }
    setOpen(next);
  };
  // Try with sound first (the tap that opened the video allows it); if the browser
  // refuses, play muted and show "Tap for sound".
  const startVideo = (element: HTMLVideoElement) => {
    element.muted = false;
    setMuted(false);
    element.play().catch(() => {
      element.muted = true;
      setMuted(true);
      void element.play().catch(() => setPaused(true));
    });
  };
  const togglePlay = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused)
      void el.play().catch(() => {
        /* stays paused */
      });
    else el.pause();
  };
  const toggleMute = () => {
    const el = video.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
    if (!el.muted && el.paused)
      void el.play().catch(() => {
        /* stays paused */
      });
  };
  useEffect(() => {
    changeOpen(false);
  }, [pathname]);
  // Start once per opening (the dialog content mounts after open turns true).
  useEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => {
      if (video.current) startVideo(video.current);
    });
    return () => window.cancelAnimationFrame(id);
  }, [open]);
  if (!visible || !introPublicPath(pathname)) return null;

  return (
    <>
      <div className="relative flex h-9 items-center bg-linear-to-r from-announcement-start to-announcement-end text-ink-foreground sm:h-10">
        <button
          ref={trigger}
          type="button"
          aria-label="Watch the JobsAnytime intro video"
          onClick={() => changeOpen(true)}
          className="flex h-full w-full min-w-0 items-center justify-center gap-1.5 pl-2 pr-9 text-[11px] font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current sm:gap-3 sm:text-sm"
        >
          <CirclePlay aria-hidden className="size-4 shrink-0" />
          <span className="sm:hidden">See how JobsAnytime hires for you</span>
          <span className="hidden sm:inline">New: see how JobsAnytime finds your next hire</span>
          <span className="shrink-0 rounded-full bg-ink-foreground px-2 py-0.5 text-announcement-start sm:px-3">
            Watch<span className="hidden sm:inline"> (1:30)</span>
          </span>
        </button>
        <button
          type="button"
          aria-label="Hide this announcement"
          onClick={(event) => {
            event.stopPropagation();
            try {
              dismissIntro(window.localStorage, Date.now());
            } catch {
              /* Storage can be blocked. */
            }
            setVisible(false);
          }}
          className="absolute right-0 flex h-full w-9 items-center justify-center hover:bg-ink-foreground/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent
          className="inset-0 left-0 top-0 h-dvh w-full max-w-none translate-x-0 translate-y-0 gap-0 overflow-hidden rounded-none border-0 bg-black p-0 text-white shadow-none data-[state=open]:zoom-in-100 [&>button:last-child]:hidden sm:inset-auto sm:left-1/2 sm:top-1/2 sm:h-[min(90dvh,860px)] sm:w-[calc(min(90dvh,860px)*9/16)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:shadow-2xl"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
        >
          <DialogTitle className="sr-only">JobsAnytime intro video</DialogTitle>
          <DialogDescription className="sr-only">
            See how JobsAnytime finds your next hire.
          </DialogDescription>
          <img
            src="/videos/jobsanytime-intro-poster.jpg"
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl"
          />
          {failed ? (
            <p
              role="status"
              className="relative flex h-full items-center justify-center text-white/80"
            >
              Video coming soon
            </p>
          ) : (
            <video
              ref={video}
              aria-label="JobsAnytime intro video"
              playsInline
              preload="metadata"
              poster="/videos/jobsanytime-intro-poster.jpg"
              src="/videos/jobsanytime-intro.mp4"
              onClick={togglePlay}
              onTimeUpdate={(event) => {
                const el = event.currentTarget;
                setProgress(el.duration ? el.currentTime / el.duration : 0);
              }}
              onPlay={() => setPaused(false)}
              onPause={() => setPaused(true)}
              onEnded={() => setPaused(true)}
              onError={() => {
                video.current?.pause();
                setFailed(true);
              }}
              className="relative h-full w-full cursor-pointer object-contain"
            />
          )}
          {/* Top bar: progress, sound, close */}
          <div className="pointer-events-none absolute inset-x-0 top-0 bg-linear-to-b from-black/60 to-transparent px-3 pb-8 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div className="h-1 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-white transition-[width] duration-200 ease-linear"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? "Turn sound on" : "Turn sound off"}
                className="pointer-events-auto flex h-10 items-center gap-2 rounded-full bg-black/40 px-3 text-sm font-medium backdrop-blur-md hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-white"
              >
                {muted ? (
                  <VolumeX aria-hidden className="size-5" />
                ) : (
                  <Volume2 aria-hidden className="size-5" />
                )}
                {muted && <span>Tap for sound</span>}
              </button>
              <DialogClose
                aria-label="Close video"
                className="pointer-events-auto flex size-10 items-center justify-center rounded-full bg-black/40 backdrop-blur-md hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-white"
              >
                <X aria-hidden className="size-5" />
              </DialogClose>
            </div>
          </div>
          {paused && !failed && (
            <button
              type="button"
              onClick={togglePlay}
              aria-label="Play video"
              className="absolute left-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow-lg focus-visible:outline-2 focus-visible:outline-white"
            >
              <Play aria-hidden className="ml-1 size-7 fill-current" />
            </button>
          )}
          {/* Bottom: actions over the video */}
          <div className="absolute inset-x-0 bottom-0 grid grid-cols-2 gap-3 bg-linear-to-t from-black/80 via-black/40 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-12">
            <Button asChild size="lg" className="rounded-full font-semibold shadow-lg">
              <Link to="/post-a-job" onClick={() => changeOpen(false)}>
                Post a job
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="rounded-full border-white/50 bg-white/10 font-semibold text-white backdrop-blur-md hover:bg-white/20 hover:text-white"
            >
              <Link to="/jobs" onClick={() => changeOpen(false)}>
                Browse jobs
              </Link>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
