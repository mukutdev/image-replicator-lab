import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { CompanyLogo, PageHeader, StatusPill } from "@/components/jobsanytime";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import {
  candidateApplications,
  candidateStatusLabels,
  companyById,
  jobById,
  type CandidateApplication,
} from "@/mocks";

export const Route = createFileRoute("/candidate/applications")({
  head: () => pageHead("Applications", "Track every job you've applied to and where it stands."),
  component: ApplicationsPage,
});

function fmtDate(iso: string) {
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function ApplicationsPage() {
  const [open, setOpen] = useState<CandidateApplication | null>(null);
  const rows = candidateApplications.map((a) => {
    const job = jobById(a.job_id);
    return { app: a, job, company: job ? companyById(job.company_id) : undefined };
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Applications" description="Tap any application to see its full history." />

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-xl border border-border bg-surface md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-background text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-5 py-3 font-semibold">Job</th>
              <th className="px-5 py-3 font-semibold">Company</th>
              <th className="px-5 py-3 font-semibold">Applied</th>
              <th className="px-5 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map(({ app, job, company }) => (
              <tr key={app.id} onClick={() => setOpen(app)} className="cursor-pointer transition-colors hover:bg-background">
                <td className="px-5 py-4 font-semibold text-ink">
                  <button type="button" className="text-left hover:text-primary" onClick={() => setOpen(app)}>{job?.title}</button>
                </td>
                <td className="px-5 py-4">
                  <span className="flex items-center gap-2"><CompanyLogo id={job?.company_id ?? ""} size="sm" />{company?.name}</span>
                </td>
                <td className="nums px-5 py-4 text-muted-foreground">{fmtDate(app.applied_at)}</td>
                <td className="px-5 py-4"><StatusPill status={app.status} label={candidateStatusLabels[app.status]} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="space-y-3 md:hidden">
        {rows.map(({ app, job, company }) => (
          <li key={app.id}>
            <button type="button" onClick={() => setOpen(app)} className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface p-4 text-left">
              <CompanyLogo id={job?.company_id ?? ""} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{job?.title}</p>
                <p className="truncate text-xs text-muted-foreground">{company?.name} · {fmtDate(app.applied_at)}</p>
              </div>
              <StatusPill status={app.status} label={candidateStatusLabels[app.status]} />
            </button>
          </li>
        ))}
      </ul>

      <Sheet open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {open ? <ApplicationDetail app={open} /> : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ApplicationDetail({ app }: { app: CandidateApplication }) {
  const job = jobById(app.job_id);
  const company = job ? companyById(job.company_id) : undefined;
  const ended = app.status === "rejected";
  return (
    <>
      <SheetHeader className="text-left">
        <div className="flex items-center gap-3">
          <CompanyLogo id={job?.company_id ?? ""} size="md" />
          <div>
            <SheetTitle>{job?.title}</SheetTitle>
            <SheetDescription>{company?.name}</SheetDescription>
          </div>
        </div>
        <div className="pt-2"><StatusPill status={app.status} label={candidateStatusLabels[app.status]} /></div>
      </SheetHeader>
      <div className="px-4">
        <h3 className="mb-4 text-sm font-semibold text-ink">Status timeline</h3>
        <ol className="relative space-y-6 border-l border-border pl-6">
          {app.timeline.map((e, i) => {
            const last = i === app.timeline.length - 1;
            return (
              <li key={e.label} className="relative">
                <span
                  className={cn(
                    "absolute -left-[33px] flex size-5 items-center justify-center rounded-full border-2 bg-surface",
                    last && ended ? "border-destructive text-destructive" : "border-primary text-primary",
                    last && !ended && "bg-primary text-primary-foreground",
                  )}
                >
                  <Check className="size-3" aria-hidden />
                </span>
                <p className="text-sm font-semibold text-ink">{e.label}</p>
                <p className="nums text-xs text-muted-foreground">{fmtDate(e.date)}</p>
                {e.note ? <p className="mt-1 text-sm text-foreground">{e.note}</p> : null}
              </li>
            );
          })}
        </ol>
        {job ? (
          <Button asChild variant="outline" className="mt-8 w-full">
            <Link to="/jobs/$slug" params={{ slug: job.slug }}>View job</Link>
          </Button>
        ) : null}
      </div>
    </>
  );
}
