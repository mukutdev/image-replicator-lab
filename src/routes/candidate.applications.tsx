import { InterviewReminder } from "@/components/candidate/InterviewReminder";
import { APPLICATION_STATUS_LABEL } from "@/lib/employer-jobs";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Briefcase } from "lucide-react";
import { PageHeader, EmptyState } from "@/components/jobsanytime";
import { DbCompanyLogo } from "@/components/jobsanytime/PublicJobCard";
import { Button } from "@/components/ui/button";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { feedbackQuery, seekerReasonText, type ApplicationFeedback } from "@/lib/feedback";
import { getMyPrescreenDebrief, interviewLinkLabel, myInterviewSessions } from "@/lib/prescreen";
import { listMyApplications } from "@/lib/db/applications";
import { friendlyError } from "@/lib/db/errors";
import { PAGE_SIZE, type ApplicationStatus } from "@/lib/db/types";

export const Route = createFileRoute("/candidate/applications")({
  head: () => pageHead("Applications", "Track every job you've applied to and where it stands."),
  component: ApplicationsPage,
});

/** What the candidate sees for each status the employer sets. */
export const CANDIDATE_STATUS: Record<ApplicationStatus, { label: string; className: string }> = {
  applied: { label: APPLICATION_STATUS_LABEL.applied, className: "bg-primary/10 text-primary" },
  reviewed: { label: APPLICATION_STATUS_LABEL.reviewed, className: "bg-muted text-ink" },
  interview: { label: APPLICATION_STATUS_LABEL.interview, className: "bg-match-strong text-match-strong-foreground" },
  hired: { label: APPLICATION_STATUS_LABEL.hired, className: "bg-match-strong text-match-strong-foreground" },
  not_a_fit: { label: "Not selected", className: "bg-destructive/10 text-destructive" },
};

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function Pill({ s }: { s: ApplicationStatus }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", CANDIDATE_STATUS[s].className)}>{CANDIDATE_STATUS[s].label}</span>;
}

/** Link to the candidate's interview for this application: Start / Continue / Done. */
function InterviewLink({ s }: { s: { id: string; status: string } | undefined }) {
  if (!s) return null;
  const label = interviewLinkLabel(s.status);
  if (label === "Done") return <p className="mt-1.5 text-xs font-medium text-muted-foreground">Interview: Done</p>;
  return (
    <Button asChild variant="outline" size="sm" className="mt-2">
      <Link to="/candidate/interview/$sessionId" params={{ sessionId: s.id }}>Interview: {label}</Link>
    </Button>
  );
}

/** Plain-text tips after a "Not selected" with an interview; hidden when the server has none. */
function InterviewTips({ applicationId, show }: { applicationId: string; show: boolean }) {
  const q = useQuery({
    queryKey: ["candidate", "interview-debrief", applicationId],
    queryFn: () => getMyPrescreenDebrief(applicationId),
    enabled: show,
  });
  const d = q.data;
  if (!d || (!d.strengths.length && !d.improve.length && !d.next_time)) return null;
  return (
    <div className="mt-2 max-w-md space-y-2 rounded-lg border border-border bg-background p-3 text-sm font-normal">
      <p className="font-semibold text-ink">Tips from your interview</p>
      {d.strengths.length ? (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">What went well</p>
          <ul className="list-disc pl-4 text-foreground">{d.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </div>
      ) : null}
      {d.improve.length ? (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Try next time</p>
          <ul className="list-disc pl-4 text-foreground">{d.improve.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </div>
      ) : null}
      {d.next_time ? <p className="italic text-muted-foreground">{d.next_time}</p> : null}
    </div>
  );
}

/** Shared "Not selected" feedback: reason sentence + note as plain text (never HTML). */
function SeekerFeedback({ f }: { f: ApplicationFeedback | undefined }) {
  if (!f) return null;
  const sentence = seekerReasonText(f.reason);
  if (!sentence && !f.note) return null;
  return (
    <div className="mt-2 max-w-md space-y-1.5 text-sm font-normal text-foreground">
      {sentence ? <p>{sentence}</p> : null}
      {f.note ? <blockquote className="whitespace-pre-line rounded-md border-l-2 border-primary/40 bg-background px-3 py-2 italic">{f.note}</blockquote> : null}
    </div>
  );
}

function ApplicationsPage() {
  const { session } = Route.useRouteContext();
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["candidate", "applications", session.userId, page],
    queryFn: () => listMyApplications(page),
    refetchInterval: 60_000,
    refetchOnWindowFocus: false,
  });
  const rows = q.data?.rows ?? [];
  const total = q.data?.total ?? 0;
  const fbQ = useQuery(feedbackQuery(session.userId, rows.filter((a) => a.status === "not_a_fit").map((a) => a.id)));
  const fbFor = (id: string) => fbQ.data?.find((f) => f.application_id === id);
  const ivQ = useQuery({ queryKey: ["candidate", "interview-sessions", session.userId], queryFn: () => myInterviewSessions(session.userId) });
  const ivFor = (id: string) => ivQ.data?.find((s) => s.application_id === id);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Applications" description="Status updates as soon as the employer changes it." />

      <InterviewReminder userId={session.userId} />
      {q.isLoading ? <TableSkeleton rows={4} /> : q.isError ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{friendlyError(q.error)}</p>
      ) : !rows.length ? (
        <EmptyState icon={Briefcase} title="No applications yet" description="When you apply to a job, it shows up here with its live status."
          action={<Button asChild><Link to="/jobs">Browse jobs</Link></Button>} />
      ) : (
        <>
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
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-4 font-semibold text-ink">
                      {a.job ? <><Link preload={false} to="/jobs/$slug" params={{ slug: a.job.slug }} className="hover:text-primary">{a.job.title}</Link>{a.job.status !== "active" ? <span className="ml-2 text-xs font-normal text-muted-foreground">Job closed</span> : null}</> : "Job removed"}
                    </td>
                    <td className="px-5 py-4">
                      <span className="flex items-center gap-2"><DbCompanyLogo name={a.job?.company?.name ?? "?"} url={a.job?.company?.logo_url} />{a.job?.company?.name}</span>
                    </td>
                    <td className="nums px-5 py-4 text-muted-foreground">{fmt(a.created_at)}</td>
                    <td className="px-5 py-4"><Pill s={a.status} /><InterviewLink s={ivFor(a.id)} /><SeekerFeedback f={fbFor(a.id)} /><InterviewTips applicationId={a.id} show={a.status === "not_a_fit" && !!ivFor(a.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-3 md:hidden">
            {rows.map((a) => (
              <li key={a.id} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex items-center gap-3">
                  <DbCompanyLogo name={a.job?.company?.name ?? "?"} url={a.job?.company?.logo_url} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{a.job ? <Link preload={false} to="/jobs/$slug" params={{ slug: a.job.slug }} className="break-words hover:text-primary">{a.job.title}</Link> : "Job removed"}</p>{a.job && a.job.status !== "active" ? <p className="text-xs text-muted-foreground">Job closed</p> : null}
                    <p className="truncate text-xs text-muted-foreground">{a.job?.company?.name} · {fmt(a.created_at)}</p>
                  </div>
                  <Pill s={a.status} />
                </div>
                <InterviewLink s={ivFor(a.id)} />
                <SeekerFeedback f={fbFor(a.id)} />
                <InterviewTips applicationId={a.id} show={a.status === "not_a_fit" && !!ivFor(a.id)} />
              </li>
            ))}
          </ul>
          {pages > 1 ? (
            <div className="flex items-center justify-between text-sm">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="nums text-muted-foreground">Page {page} of {pages}</span>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
