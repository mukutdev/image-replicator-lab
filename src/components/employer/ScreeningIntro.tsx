import { useEffect, useState } from "react";
import { ChevronDown, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePricing } from "@/config/plans";
import { screeningLimitLines } from "@/config/prescreen";

const KEY = (userId: string) => `ja:screening-intro-seen:${userId}`;

/** Explainer at the top of the screening page: open on the first visit, collapsed afterwards. */
export function ScreeningIntro({ userId }: { userId: string }) {
  const [open, setOpen] = useState(true);
  const pricing = usePricing();
  useEffect(() => {
    try {
      if (localStorage.getItem(KEY(userId)) === "1") setOpen(false);
      else localStorage.setItem(KEY(userId), "1");
    } catch { /* storage unavailable */ }
  }, [userId]);
  return (
    <section className="rounded-xl border border-primary/30 bg-primary/5 p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary"><ClipboardCheck className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-ink">What is candidate screening?</h2>
            <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              {open ? "Hide" : "Show"}<ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
            </Button>
          </div>
          {open ? (
            <>
              <p className="mt-1 text-sm text-foreground">Candidate screening asks every applicant a few questions — written or a short voice/video interview — so you can see who fits before you call anyone. AI writes a summary and a scorecard for each one. Saves hours on every job.</p>
              <ol className="mt-3 grid gap-2 text-sm text-foreground sm:grid-cols-3">
                <li><span className="font-semibold text-primary">1</span> Choose questions</li>
                <li><span className="font-semibold text-primary">2</span> Applicants answer</li>
                <li><span className="font-semibold text-primary">3</span> Review the results</li>
              </ol>
              <p className="mt-3 text-sm font-semibold text-ink">How many candidates can be screened</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-foreground">{screeningLimitLines(pricing).map((l) => <li key={l}>{l}</li>)}</ul>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
