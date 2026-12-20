import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CirclePlay, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { dismissIntro, introDismissed, introPublicPath } from "@/lib/intro-announcement";

export function IntroAnnouncement({ pathname }: { pathname: string }) {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    try { setVisible(!introDismissed(window.localStorage, Date.now())); } catch { setVisible(true); }
  }, []);

  const changeOpen = (next: boolean) => {
    if (!next && video.current) {
      video.current.pause();
      video.current.currentTime = 0;
    }
    if (next) setFailed(false);
    setOpen(next);
  };
  useEffect(() => { changeOpen(false); }, [pathname]);
  if (!visible || !introPublicPath(pathname)) return null;

  return (
    <>
      <div className="relative flex h-9 items-center bg-linear-to-r from-announcement-start to-announcement-end text-ink-foreground sm:h-10">
        <button ref={trigger} type="button" aria-label="Watch the JobsAnytime intro video" onClick={() => changeOpen(true)}
          className="flex h-full w-full min-w-0 items-center justify-center gap-1.5 pl-2 pr-9 text-[11px] font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current sm:gap-3 sm:text-sm">
          <CirclePlay aria-hidden className="size-4 shrink-0" />
          <span className="sm:hidden">See how JobsAnytime hires for you</span>
          <span className="hidden sm:inline">New: see how JobsAnytime finds your next hire</span>
          <span className="shrink-0 rounded-full bg-ink-foreground px-2 py-0.5 text-announcement-start sm:px-3">
            Watch<span className="hidden sm:inline"> (1:30)</span>
          </span>
        </button>
        <button type="button" aria-label="Hide this announcement" onClick={(event) => {
          event.stopPropagation();
          try { dismissIntro(window.localStorage, Date.now()); } catch { /* Storage can be blocked. */ }
          setVisible(false);
        }} className="absolute right-0 flex h-full w-9 items-center justify-center hover:bg-ink-foreground/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current">
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent className="max-h-[96dvh] w-full max-w-lg gap-3 overflow-y-auto p-4 pt-10 sm:w-[calc(100%-2rem)]"
          onCloseAutoFocus={(event) => { event.preventDefault(); trigger.current?.focus(); }}>
          <DialogTitle className="sr-only">JobsAnytime intro video</DialogTitle>
          <DialogDescription className="sr-only">See how JobsAnytime finds your next hire.</DialogDescription>
          {failed ? <p role="status" className="py-16 text-center text-muted-foreground">Video coming soon</p> : (
            <video ref={(element) => {
              video.current = element;
              if (element && open) void element.play().catch(() => { /* Native controls allow a manual retry if autoplay is blocked. */ });
            }} aria-label="JobsAnytime intro video" controls playsInline preload="none" autoPlay
              poster="/videos/jobsanytime-intro-poster.jpg" src="/videos/jobsanytime-intro.mp4"
              onError={() => { video.current?.pause(); setFailed(true); }}
              className="mx-auto aspect-[9/16] max-h-[calc(96dvh-8rem)] w-full rounded-xl bg-ink object-contain sm:max-h-[80vh] sm:w-auto" />
          )}
          <div className="grid grid-cols-2 gap-3">
            <Button asChild><Link to="/employer/jobs/new" onClick={() => changeOpen(false)}>Post a job</Link></Button>
            <Button asChild variant="outline"><Link to="/jobs" onClick={() => changeOpen(false)}>Browse jobs</Link></Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
