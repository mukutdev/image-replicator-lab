import { Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { MatchBadge } from "@/components/jobsanytime";
import { CandidateProfileSheet } from "@/components/jobsanytime/CandidateProfileSheet";
import { initialsOf } from "@/components/jobsanytime/PoolCandidateCard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { byTier, detailsLocked, displayName } from "@/lib/employer-contact";
import { candidatePool, type EmployerJob, type PoolCandidate } from "@/mocks";

export const applicantStatuses = ["New", "Reviewed", "Shortlisted", "Interview", "Hired", "Not a fit"] as const;
type AppStatus = (typeof applicantStatuses)[number];

function applicantsFor(job: EmployerJob): PoolCandidate[] {
  const own = candidatePool.filter((c) => c.job_id === job.id);
  const list = own.length ? own : candidatePool;
  return list.slice(0, Math.min(job.applications, 12)).sort(byTier);
}

export function ApplicantsSheet({ job, onClose }: { job: EmployerJob | null; onClose: () => void }) {
  const [status, setStatus] = useState<Record<string, AppStatus>>({});
  const [open, setOpen] = useState<PoolCandidate | null>(null);
  const list = job ? applicantsFor(job) : [];

  return (
    <>
      <Sheet open={!!job} onOpenChange={(v) => !v && onClose()}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader className="text-left">
            <SheetTitle>Applicants</SheetTitle>
            <SheetDescription>{job?.title} · <span className="nums">{list.length}</span> applicants</SheetDescription>
            {job ? <Link to="/employer/recruit" search={{ job: job.id }} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"><Sparkles className="size-4" />Find candidates with AI Recruit</Link> : null}
            {job ? <Link to="/employer/prescreening/$jobId" params={{ jobId: job.id }} search={{ tab: "review" }} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"><Sparkles className="size-4" />Prescreening interviews</Link> : null}
          </SheetHeader>
          {list.length ? (
            <ul className="divide-y divide-border px-4 pb-6">
              {list.map((c, i) => {
                const s = status[c.id] ?? (i < 2 ? "New" : i % 3 === 0 ? "Reviewed" : "New");
                return (
                  <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                    <button type="button" onClick={() => setOpen(c)} className="flex min-w-0 items-center gap-3 text-left">
                      <Avatar className="size-10 shrink-0"><AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">{initialsOf(c.name)}</AvatarFallback></Avatar>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-ink hover:text-primary">{displayName(c.name, detailsLocked)}</span>
                        <span className="block truncate text-xs text-muted-foreground">{c.current_title}</span>
                        {c.reasons[0] ? <span className="block truncate text-xs text-foreground">{c.reasons[0]}</span> : null}
                        <span className="mt-1 flex flex-wrap items-center gap-2"><MatchBadge tier={c.tier} className="whitespace-nowrap" /><span className="nums text-xs text-muted-foreground">Applied Sep {24 - (i % 10)}</span></span>
                      </span>
                    </button>
                    <Select value={s} onValueChange={(v) => setStatus((m) => ({ ...m, [c.id]: v as AppStatus }))}>
                      <SelectTrigger className="h-8 w-[108px] text-xs" aria-label={`Status for ${c.name}`}><SelectValue /></SelectTrigger>
                      <SelectContent>{applicantStatuses.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                    </Select>
                  </li>
                );
              })}
            </ul>
          ) : <p className="px-4 text-sm text-muted-foreground">No applicants yet.</p>}
        </SheetContent>
      </Sheet>
      <CandidateProfileSheet c={open} onClose={() => setOpen(null)} locked={detailsLocked} />
    </>
  );
}
