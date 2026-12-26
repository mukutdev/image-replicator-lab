import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { ClientOnly } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useFeatureOn } from "@/lib/feature-switches";
import { availableSteps, createTourMemory, TOUR_PADDING, TOUR_START_DELAY, tourCardPosition, tourSeenKey, type HelpTour, type TourRect, type TourStep } from "@/lib/help-tours";

type ActiveTour = { tour: HelpTour; steps: TourStep[]; index: number; userId: string; path: string };
type TourContextValue = { currentTour: HelpTour | undefined; guides: HelpTour[]; start: (id?: string) => void; openGuide: (id: string) => void; close: () => void };
const TourContext = createContext<TourContextValue | null>(null);
export function useTour() {
  const context = useContext(TourContext);
  if (!context) throw new Error("useTour must be used inside TourProvider");
  return context;
}

function visibleTarget(selector: string): HTMLElement | null {
  try {
    return Array.from(document.querySelectorAll<HTMLElement>(selector)).find(el => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      // A modal sets aria-hidden on the background for assistive technology;
      // that must not make a visibly highlighted tour target disappear.
      return rect.width > 0 && rect.height > 0 && el.getClientRects().length > 0 && style.visibility !== "hidden" && style.display !== "none" && !el.closest('[hidden]');
    }) ?? null;
  } catch { return null; }
}

/** True while a site pop-up (dialog) is open. Tours must not point at the page behind it (Aron Dec 6: "Apply in one tap" step showed behind the Apply pop-up). */
function pageDialogOpen(): boolean {
  // Aron #12: the tour card is itself a dialog; it must not count, or the tour closed itself 0.4 s after opening.
  try { return !!document.querySelector('[role="dialog"][data-state="open"]:not(.tour-card), [role="alertdialog"][data-state="open"]'); } catch { return false; }
}

/** UI-only tour state; no account records, navigation side effects or seen keys during SSR. */
export function TourProvider({ userId, pathname, ready, guides, currentTour, navigate, children }: {
  userId: string | null; pathname: string; ready: boolean; guides: HelpTour[]; currentTour?: HelpTour | undefined;
  navigate: (tour: HelpTour) => void; children: ReactNode;
}) {
  const [active, setActive] = useState<ActiveTour | null>(null);
  const autoTours = useFeatureOn("help_tours_autostart");
  const [queued, setQueued] = useState<{ id: string; userId: string } | null>(null);
  const memory = useRef<ReturnType<typeof createTourMemory> | null>(null);
  const view = useRef({ path: pathname, userId, started: false });
  if (view.current.path !== pathname || view.current.userId !== userId) view.current = { path: pathname, userId, started: false };
  const close = useCallback(() => setActive(null), []);
  const begin = useCallback((tour: HelpTour) => {
    if (!userId) return;
    if (!memory.current) {
      let storage: Storage | null = null;
      try { storage = window.localStorage; } catch { /* Storage is optional. */ }
      memory.current = createTourMemory(storage);
    }
    const steps = availableSteps(tour.steps, s => !!visibleTarget(s));
    view.current.started = true;
    memory.current.mark(tourSeenKey(userId, tour));
    if (steps.length) setActive({ tour, steps, index: 0, userId, path: pathname });
  }, [userId, pathname]);
  const start = useCallback((id?: string) => {
    const tour = id ? guides.find(t => t.id === id) : currentTour;
    if (!tour || !userId) return;
    view.current.started = true;
    if (ready) begin(tour); else setQueued({ id: tour.id, userId });
  }, [begin, currentTour, guides, ready, userId]);
  const openGuide = useCallback((id: string) => {
    const tour = guides.find(t => t.id === id);
    if (!tour || !userId) return;
    close();
    if (currentTour?.id === id) { start(id); return; }
    setQueued({ id, userId });
    navigate(tour);
  }, [guides, userId, close, currentTour, start, navigate]);

  useEffect(() => { setActive(null); }, [pathname, userId]);
  useEffect(() => {
    if (!queued || queued.userId !== userId) { if (queued) setQueued(null); return; }
    if (!ready || currentTour?.id !== queued.id) return;
    view.current.started = true;
    const timer = setTimeout(() => { begin(currentTour); setQueued(null); }, 0);
    return () => clearTimeout(timer);
  }, [queued, userId, currentTour, ready, begin]);
  useEffect(() => {
    if (!autoTours || !ready || !userId || !currentTour || active || queued || view.current.started) return;
    if (!memory.current) {
      let storage: Storage | null = null;
      try { storage = window.localStorage; } catch { /* Storage is optional. */ }
      memory.current = createTourMemory(storage);
    }
    if (memory.current.has(tourSeenKey(userId, currentTour))) return;
    const timer = setTimeout(() => { if (!view.current.started && !pageDialogOpen()) begin(currentTour); }, TOUR_START_DELAY);
    return () => clearTimeout(timer);
  }, [autoTours, ready, userId, currentTour, active, queued, begin]);

  const context = useMemo(() => ({ guides, currentTour, start, openGuide, close }), [guides, currentTour, start, openGuide, close]);
  const move = (direction: number) => {
    if (!active) return;
    let index = active.index + direction;
    while (index >= 0 && index < active.steps.length) {
      const next = active.steps[index];
      if (next && (!next.target || visibleTarget(next.target))) { setActive({ ...active, index }); return; }
      index += direction;
    }
    if (direction > 0) close();
  };
  return <TourContext.Provider value={context}>{children}
    <ClientOnly>{active && active.path === pathname && active.userId === userId ? <TourOverlay active={active} close={close} move={move} /> : null}</ClientOnly>
  </TourContext.Provider>;
}

function TourOverlay({ active, close, move }: { active: ActiveTour; close: () => void; move: (n: number) => void }) {
  const step = active.steps[active.index];
  const card = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState<TourRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 900 });
  const [cardHeight, setCardHeight] = useState(260);
  const maskId = `tour-mask-${active.tour.id}`;
  useEffect(() => {
    if (!step) return;
    const target = step.target ? visibleTarget(step.target) : null;
    if (step.target && !target) { move(1); return; }
    // A pop-up opened over the page: end the tour instead of pointing behind it (Help can replay it).
    const behindDialog = () => pageDialogOpen() && !(target && target.closest('[role="dialog"], [role="alertdialog"]'));
    if (behindDialog()) { close(); return; }
    const dialogWatch = window.setInterval(() => { if (behindDialog()) close(); }, 400);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target?.scrollIntoView({ block: "center", inline: "nearest", behavior: reduced ? "instant" : "smooth" });
    const update = () => {
      const box = target?.getBoundingClientRect();
      setRect(box ? { left: box.left - TOUR_PADDING, top: box.top - TOUR_PADDING, width: box.width + TOUR_PADDING * 2, height: box.height + TOUR_PADDING * 2 } : null);
      setViewport({ width: window.innerWidth, height: window.visualViewport?.height ?? window.innerHeight });
      if (card.current) setCardHeight(card.current.getBoundingClientRect().height);
    };
    update();
    const observer = new ResizeObserver(update);
    if (target) observer.observe(target);
    if (card.current) observer.observe(card.current);
    // Skip a step only when its target stays gone (a re-render briefly removes it; that used to race the tour to its end).
    let gone: number | undefined;
    const mutations = new MutationObserver(() => {
      if (!step.target) return;
      if (visibleTarget(step.target)) { window.clearTimeout(gone); gone = undefined; return; }
      if (gone === undefined) gone = window.setTimeout(() => { if (step.target && !visibleTarget(step.target)) move(1); }, 800);
    });
    mutations.observe(document.getElementById("main-content") ?? document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", update, true); window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => { window.clearInterval(dialogWatch); window.clearTimeout(gone); observer.disconnect(); mutations.disconnect(); window.removeEventListener("scroll", update, true); window.removeEventListener("resize", update); window.visualViewport?.removeEventListener("resize", update); };
  }, [step]); // move always acts on the current step; tracking listeners are rebuilt for each step.
  if (!step) return null;
  const position = tourCardPosition(rect, viewport, cardHeight, step.placement);
  return <DialogPrimitive.Root open onOpenChange={open => { if (!open) close(); }}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="tour-overlay fixed inset-0 z-[80]">
        <svg className="size-full" aria-hidden>
          <defs><mask id={maskId}><rect width="100%" height="100%" fill="white" />{rect ? <rect className="tour-cutout" x={rect.left} y={rect.top} width={rect.width} height={rect.height} rx="12" fill="black" /> : null}</mask></defs>
          <rect className="fill-tour-scrim" width="100%" height="100%" mask={`url(#${maskId})`} />
          {rect ? <rect className="tour-cutout fill-none stroke-primary" x={rect.left} y={rect.top} width={rect.width} height={rect.height} rx="12" strokeWidth="2" /> : null}
        </svg>
      </DialogPrimitive.Overlay>
      <DialogPrimitive.Content ref={card} style={position} aria-describedby="tour-body"
        onPointerDownOutside={event => event.preventDefault()}
        className="tour-card fixed z-[81] max-h-[85dvh] overflow-y-auto rounded-xl border border-border bg-surface p-5 text-ink shadow-overlay outline-none max-sm:rounded-b-none max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="pr-8"><p className="text-xs font-semibold uppercase text-primary">STEP {active.index + 1}/{active.steps.length}</p>
          <DialogPrimitive.Title className="mt-2 text-lg font-bold leading-snug">{step.title}</DialogPrimitive.Title></div>
        <div role="progressbar" aria-label="Tour progress" aria-valuemin={0} aria-valuemax={active.steps.length} aria-valuenow={active.index + 1} className="mt-3 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${(active.index + 1) / active.steps.length * 100}%` }} /></div>
        <DialogPrimitive.Description id="tour-body" className="mt-4 text-sm leading-relaxed text-muted-foreground">{step.body}</DialogPrimitive.Description>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <Button variant="link" size="sm" className="min-h-11 shrink-0 px-0 text-muted-foreground" onClick={close}>Skip tour</Button>
          <div className="ml-auto flex gap-1"><Button variant="ghost" size="sm" className="min-h-11" disabled={active.index === 0} onClick={() => move(-1)}><ChevronLeft className="size-3" />Back</Button>
            <Button size="sm" className="min-h-11" onClick={() => move(1)}>{active.index === active.steps.length - 1 ? "Got it" : <>Next<ChevronRight className="size-3" /></>}</Button></div>
        </div>
        <Button variant="ghost" size="icon" className="absolute right-2 top-2" aria-label="Close tour" onClick={close}><X className="size-4" /></Button>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>;
}