import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, FileText, Mail, MapPin, Phone } from "lucide-react";
import { toast } from "sonner";
import { initialsOf } from "@/components/jobsanytime/PoolCandidateCard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { listJobApplicantsDetailed, setApplicationStatus, type JobApplicant } from "@/lib/db/applications";
import { friendlyError } from "@/lib/db/errors";
import { resumeSignedUrl } from "@/lib/db/storage";
import type { ApplicationStatus } from "@/lib/db/types";
import { APPLICATION_STATUS_LABEL } from "@/lib/employer-jobs";
import { cn } from "@/lib/utils";

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Real applicants for one job, newest first. Status changes are saved. */
export function JobApplicantsSheet({ job, onClose }: { job: { id: string; title: string } | null; onClose: () => void }) {
  const q = useQuery({
    queryKey: ["employer", "applicants", job?.id],
    queryFn: () => listJobApplicantsDetailed(job!.id),
    enabled: !!job,
  });
  const [open, setOpen] = useState<string | null>(null);
  const list = q.data?.rows ?? [];

  return (
    <Sheet open={!!job} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="text-left">
          <SheetTitle>Applicants</SheetTitle>
          <SheetDescription>{job?.title} · <span className="nums">{q.data?.total ?? 0}</span> applicants · newest first</SheetDescription>
        </SheetHeader>
        {q.isLoading ? (
          <div className="space-y-3 px-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : q.isError ? (
          <p role="alert" className="px-4 text-sm text-destructive">{friendlyError(q.error)}</p>
        ) : list.length ? (
          <ul className="divide-y divide-border px-4 pb-6">
            {list.map((a) => <ApplicantRow key={a.id} a={a} jobId={job!.id} open={open === a.id} onToggle={() => setOpen(open === a.id ? null : a.id)} />)}
          </ul>
        ) : <p className="px-4 text-sm text-muted-foreground">No applicants yet.</p>}
      </SheetContent>
    </Sheet>
  );
}

function ApplicantRow({ a, jobId, open, onToggle }: { a: JobApplicant; jobId: string; open: boolean; onToggle: () => void }) {
  const qc = useQueryClient();
  const [opening, setOpening] = useState(false);
  const m = useMutation({
    mutationFn: (s: ApplicationStatus) => setApplicationStatus(a.id, s),
    onSuccess: (_d, s) => { toast.success(`${a.name}: ${APPLICATION_STATUS_LABEL[s]}`); void qc.invalidateQueries({ queryKey: ["employer"] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const openResume = async () => {
    if (!a.resume_path) return;
    const w = window.open("", "_blank");
    setOpening(true);
    try {
      const url = await resumeSignedUrl(a.resume_path);
      if (w) w.location.href = url; else window.location.href = url;
    } catch (e) {
      w?.close();
      toast.error(friendlyError(e, "Couldn't open the resume. Please try again."));
    } finally {
      setOpening(false);
    }
  };
  const status = m.isPending ? m.variables! : a.status;

  return (
    <li className="py-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-w-0 items-center gap-3 text-left">
          <Avatar className="size-10 shrink-0"><AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">{initialsOf(a.name)}</AvatarFallback></Avatar>
          <span className="min-w-0">
            <span className="flex items-center gap-1 truncate font-semibold text-ink hover:text-primary">{a.name}<ChevronDown className={cn("size-3.5 shrink-0 transition-transform", open && "rotate-180")} /></span>
            {a.headline ? <span className="block truncate text-xs text-muted-foreground">{a.headline}</span> : null}
            <span className="nums block text-xs text-muted-foreground">Applied {fmt(a.created_at)}</span>
          </span>
        </button>
        <Select value={status} onValueChange={(v) => m.mutate(v as ApplicationStatus)} disabled={m.isPending}>
          <SelectTrigger className="h-8 w-[112px] text-xs" aria-label={`Status for ${a.name}`}><SelectValue /></SelectTrigger>
          <SelectContent>{(Object.keys(APPLICATION_STATUS_LABEL) as ApplicationStatus[]).map((s) => <SelectItem key={s} value={s}>{APPLICATION_STATUS_LABEL[s]}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {open ? (
        <div className="mt-3 space-y-2 rounded-lg bg-background p-3 text-sm">
          {a.location ? <p className="flex items-center gap-1.5 text-foreground"><MapPin className="size-4 text-muted-foreground" />{a.location}</p> : null}
          {a.email ? <p className="flex items-center gap-1.5"><Mail className="size-4 text-muted-foreground" /><a className="text-primary hover:underline" href={`mailto:${a.email}`}>{a.email}</a></p> : null}
          {a.phone ? <p className="flex items-center gap-1.5"><Phone className="size-4 text-muted-foreground" /><a className="text-primary hover:underline" href={`tel:${a.phone}`}>{a.phone}</a></p> : null}
          {!a.email && !a.phone ? <p className="text-xs text-muted-foreground">This candidate hasn't shared their phone or email.</p> : null}
          {a.note ? <p className="whitespace-pre-line text-foreground"><span className="font-medium text-ink">Note: </span>{a.note}</p> : null}
          {a.resume_path ? (
            <Button size="sm" variant="outline" loading={opening} loadingText="Opening…" onClick={() => void openResume()}><FileText className="size-4" />Open resume</Button>
          ) : <p className="text-xs text-muted-foreground">No resume uploaded.</p>}
        </div>
      ) : null}
    </li>
  );
}
