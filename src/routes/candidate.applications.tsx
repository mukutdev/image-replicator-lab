import { APPLICATION_STATUS_LABEL } from "@/lib/employer-jobs";
import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Briefcase } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/jobsanytime";
import { DbCompanyLogo } from "@/components/jobsanytime/PublicJobCard";
import { Button } from "@/components/ui/button";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { listMyApplications } from "@/lib/db/applications";
import { seekerStartConversation } from "@/lib/messaging";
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
  not_a_fit: { label: APPLICATION_STATUS_LABEL.not_a_fit, className: "bg-destructive/10 text-destructive" },
};

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function Pill({ s }: { s: ApplicationStatus }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", CANDIDATE_STATUS[s].className)}>{CANDIDATE_STATUS[s].label}</span>;
}

function ApplicationsPage() {
  const { session } = Route.useRouteContext();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const message = useMutation({
    mutationFn: (jobId: string) => seekerStartConversation(jobId),
    onSuccess: (id) => void navigate({ to: "/candidate/messages", search: { c: id } }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });
  const messageButton = (jobId: string) => (
    <Button size="sm" variant="outline" disabled={message.isPending} onClick={() => message.mutate(jobId)}>Message employer</Button>
  );
  const q = useQuery({
    queryKey: ["candidate", "applications", session.userId, page],
    queryFn: () => listMyApplications(page),
    refetchInterval: 60_000,
    refetchOnWindowFocus: false,
  });
  const rows = q.data?.rows ?? [];
  const total = q.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Applications" description="Status updates as soon as the employer changes it." />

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
                  <th className="px-5 py-3 font-semibold"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-4 font-semibold text-ink">
                      {a.job?.status === "active" ? <Link to="/jobs/$slug" params={{ slug: a.job.slug }} className="hover:text-primary">{a.job.title}</Link> : <>{a.job?.title ?? "Job removed"}{a.job ? <span className="ml-2 text-xs font-normal text-muted-foreground">No longer open</span> : null}</>}
                    </td>
                    <td className="px-5 py-4">
                      <span className="flex items-center gap-2"><DbCompanyLogo name={a.job?.company?.name ?? "?"} url={a.job?.company?.logo_url} />{a.job?.company?.name}</span>
                    </td>
                    <td className="nums px-5 py-4 text-muted-foreground">{fmt(a.created_at)}</td>
                    <td className="px-5 py-4"><Pill s={a.status} /></td>
                    <td className="px-5 py-4">{a.job?.id ? messageButton(a.job.id) : null}</td>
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
                    <p className="truncate font-semibold text-ink">{a.job?.title ?? "Job removed"}</p>
                    <p className="truncate text-xs text-muted-foreground">{a.job?.company?.name} · {fmt(a.created_at)}</p>
                  </div>
                  <Pill s={a.status} />
                </div>
                {a.job?.id ? <div className="mt-3">{messageButton(a.job.id)}</div> : null}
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
