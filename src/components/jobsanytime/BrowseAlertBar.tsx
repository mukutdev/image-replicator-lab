import { useEffect, useState } from "react";
import { WhatsAppGroupButton } from "@/components/jobsanytime/WhatsAppGroupButton";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { JobAlertBox } from "@/components/jobsanytime/JobAlertBox";
import { useSessionInfo } from "@/lib/auth";
import { buildAlertLabel, type AlertTarget } from "@/lib/db/alerts";
import { browseBarDismissed, dismissBrowseBar, lastBrowse, rememberBrowse } from "@/lib/browse-memory";
import { useCategories } from "@/config/categories";

/** Remembers the job a visitor is looking at (renders nothing). */
export function RememberBrowse({ target }: { target: AlertTarget }) {
  const { categorySlug, subcategorySlug, marketSlug } = target;
  useEffect(() => { rememberBrowse({ categorySlug, subcategorySlug, marketSlug }); }, [categorySlug, subcategorySlug, marketSlug]);
  return null;
}

/**
 * Audit R3 p.4: small bar at the bottom of the page (never blocks it) for signed-out visitors who already opened a job:
 * "Get new Bookkeeper jobs in Brooklyn". One tap opens the usual alert form; X hides it for that kind of job.
 */
/** Aron #33: on the jobs page the bar follows the filters on screen (`current`), never an older job the visitor opened;
 *  with no filter it stays away there (the page has its own "Get these jobs by email" button). */
export function BrowseAlertBar({ current }: { current?: AlertTarget | null } = {}) {
  useCategories();
  const session = useSessionInfo();
  const [target, setTarget] = useState<AlertTarget | null>(null);
  const [open, setOpen] = useState(false);
  const cKey = current === undefined ? "none" : JSON.stringify(current);
  useEffect(() => {
    const t = current === undefined ? lastBrowse() : current;
    setTarget(t && !browseBarDismissed(t) ? t : null);
  }, [cKey]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!target || !session.known || session.data) return null;
  const label = buildAlertLabel(target);
  const close = () => { dismissBrowseBar(target); setTarget(null); };
  return (
    <>
      <div role="region" aria-label="Job alerts" className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-xl items-center gap-2 rounded-xl border border-border bg-surface p-2 pl-4 shadow-card sm:bottom-5">
        <Bell className="size-4 shrink-0 text-primary" aria-hidden />
        <p className="min-w-0 flex-1 truncate text-sm text-ink">Get new <span className="font-semibold">{label.replace(/^All new jobs$/, "jobs")}</span> by email</p>
        <Button size="sm" className="min-h-11 shrink-0" onClick={() => setOpen(true)}>Get alerts</Button>
        <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Hide" onClick={close}><X className="size-4" /></Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>{label}</DialogTitle></DialogHeader>
          <JobAlertBox target={target} heading="Get these jobs by email" subtext="Free. Unsubscribe anytime." whatsapp={false} /><WhatsAppGroupButton size="sm" className="min-h-11 w-full" />
        </DialogContent>
      </Dialog>
    </>
  );
}
