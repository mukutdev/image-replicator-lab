import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueries, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CreditCard, MoreHorizontal, Pause, Pencil, Play, Plus, Send, Sparkles, Star, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { SampleTag } from "@/components/jobsanytime/SampleTag";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { fmtDate } from "@/config/plans";
import { SectionBoundary } from "@/components/ui/section-boundary";
import { EditJobDialog } from "@/components/employer/EditJobDialog";
import { WhatsAppIcon } from "@/components/jobsanytime/WhatsAppIcon";
import { shareJobOnWhatsApp } from "@/lib/share";
import { AlertTriangle } from "lucide-react";
import { companyJobTabCounts, deleteJob, getJobById, listCompanyJobs, setJobStatus, submitFreeJob, type EmployerStatusMove } from "@/lib/db/jobs";
import { DbFriendlyError, friendlyError, JOB_HAS_APPLICANTS } from "@/lib/db/errors";
import { PAGE_SIZE, type JobStatus } from "@/lib/db/types";
import { EMPLOYMENT, JOB_STATUS_LABEL, labelOf } from "@/lib/employer-jobs";
import { startCheckout, type PaidProduct } from "@/lib/payments";
import { JobStatusTracker } from "@/components/employer/JobStatusTracker";
import { JobPreviewDialog } from "@/components/employer/JobPreviewDialog";
import { JOB_TABS, type JobTab } from "@/lib/job-progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { employerDashboardQuery, employerJobsForPage, employerTabCounts } from "@/lib/db/dashboards";
import { prescreenBadge, prescreenQuery } from "@/lib/prescreen";

export const Route = createFileRoute("/employer/jobs/")({
  head: () => pageHead("Your jobs", "Manage your job posts and applicants."),
  loader: ({ context }) => context.queryClient.ensureQueryData(employerDashboardQuery(context.session.userId)),
  validateSearch: (s: Record<string, unknown>): { payment?: string; session_id?: string; job?: string; highlight?: string } => ({
    ...(typeof s["highlight"] === "string" ? { highlight: s["highlight"] } : {}),
    ...(typeof s["payment"] === "string" ? { payment: s["payment"] } : {}),
    ...(typeof s["session_id"] === "string" ? { session_id: s["session_id"] } : {}),
    ...(typeof s["job"] === "string" ? { job: s["job"] } : {}),
  }),
  component: EmployerJobs,
});

const statusClass: Record<JobStatus, string> = {
  pending_approval: "bg-primary/10 text-primary",
  expired: "bg-destructive/10 text-destructive",
  rejected: "bg-destructive/10 text-destructive",
  active: "bg-match-strong text-match-strong-foreground",
  paused: "bg-featured/15 text-ink",
  closed: "bg-muted text-muted-foreground",
  draft: "border border-dashed border-border text-muted-foreground",
};

function StatusTag({ s }: { s: JobStatus }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", statusClass[s])}>{s === "rejected" ? "Needs changes" : JOB_STATUS_LABEL[s]}</span>;
}

type Job = Awaited<ReturnType<typeof listCompanyJobs>>["rows"][number];
const appCount = (j: Job) => (j.applications as unknown as { count: number }[] | null)?.[0]?.count ?? 0;
const DAY = 86_400_000;

function EmployerJobs() {
  const { company, session } = Route.useRouteContext();
  const { data: dashboard } = useSuspenseQuery(employerDashboardQuery(session.userId));
  const qc = useQueryClient();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<JobTab>(search.highlight ? "In review" : "Live");
  const [highlight, setHighlight] = useState(search.highlight);
  const [preview, setPreview] = useState<string | null>(null);
  const tabCounts = { data: employerTabCounts(dashboard) };
  const q = useQuery({ queryKey: ["employer", "jobs", "manage", session.userId, company.id, page, tab], queryFn: () => employerJobsForPage(dashboard, page, tab, company.id) });
  const highlightedVisible = !!highlight && !!q.data?.rows.some((j) => j.id === highlight);
  useEffect(() => { if (!highlightedVisible) return; const timer = setTimeout(() => setHighlight(undefined), 3000); return () => clearTimeout(timer); }, [highlightedVisible]);
  useEffect(() => {
    if (!highlightedVisible) return;
    const row = Array.from(document.querySelectorAll<HTMLElement>("[data-paid-job]")).find((el) => el.dataset["paidJob"] === highlight && el.getClientRects().length > 0);
    row?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [highlightedVisible, highlight]);
  const [del, setDel] = useState<Job | null>(null);
  const [delBlocked, setDelBlocked] = useState(false);
  const [edit, setEdit] = useState<Job | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["employer"] });

  /** Start Stripe checkout for an unpaid standard/featured draft. */
  const payForJob = async (jobId: string) => {
    if (payingId) return;
    setPayingId(jobId);
    try {
      const job = await getJobById(jobId);
      const product = job?.post_type === "featured" ? "featured" : "standard";
      const url = await startCheckout(jobId, product as PaidProduct, window.location.origin);
      window.location.assign(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Payment couldn't be started. Please try again.");
      setPayingId(null);
    }
  };

  // Keep existing Stripe return URLs working; result pages own confirmation.
  const handledReturn = useRef(false);
  useEffect(() => {
    if (handledReturn.current || !search.payment) return;
    handledReturn.current = true;
    if (search.payment === "success") {
      void navigate({ to: "/employer/payment/success", search: { ...(search.session_id ? { session_id: search.session_id } : {}), ...(search.job ? { job: search.job } : {}) }, replace: true });
    } else if (search.payment === "canceled") {
      void navigate({ to: "/employer/payment/canceled", search: search.job ? { job: search.job } : {}, replace: true });
    } else {
      void navigate({ to: "/employer/jobs", search: {}, replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.payment]);

  // Per-job applicant totals from the shared applicants query.
  const counts = new Map<string, { total: number; fresh: number }>();
  for (const j of dashboard.jobs) counts.set(j.id, { total: j.applicants, fresh: j.applicants_new });

  const move = useMutation({
    mutationFn: ({ j, to }: { j: Job; to: EmployerStatusMove | "submit" }) => (to === "submit" ? submitFreeJob(j.id) : setJobStatus(j.id, to)),
    onSuccess: (_d, { j, to }) => {
      toast.success(to === "paused" ? `${j.title} paused` : to === "active" ? `${j.title} is live again` : to === "closed" ? `${j.title} closed` : to === "submit" ? "Submitted for review" : `${j.title} moved to drafts`);
      void refresh();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const remove = useMutation({
    mutationFn: (j: Job) => deleteJob(j.id),
    onSuccess: (_d, j) => { toast.success(`${j.title} deleted`); setDel(null); void refresh(); },
    onError: (e) => {
      if (e instanceof DbFriendlyError && e.message === JOB_HAS_APPLICANTS) setDelBlocked(true);
      else toast.error(friendlyError(e));
    },
  });

  const rows = q.data?.rows ?? [];
  const interviews = useQueries({ queries: rows.map(j => prescreenQuery(session.userId, j.id)) });
  const interviewBadges = new Map(rows.map((j, i) => [j.id, interviews[i]?.data ? prescreenBadge(interviews[i].data) : null]));
  const total = q.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const editable = (j: Job) => j.status !== "closed" && j.status !== "expired" && !j.is_demo;

  const appsBtn = (j: Job) => {
    const c = counts.get(j.id) ?? { total: appCount(j), fresh: 0 };
    if (!c.total) {
      return (
        <Link
          to="/employer/applicants"
          search={{ job: j.id }}
          className="nums inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-ink"
          aria-label={`0 applicants for ${j.title}`}
        >
          0 applicants
        </Link>
      );
    }
    return (
      <Link
        to="/employer/applicants"
        search={{ job: j.id }}
        className="nums inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/20"
        aria-label={`${c.total} applicants, ${c.fresh} new, for ${j.title}`}
      >
        {c.total} applicant{c.total === 1 ? "" : "s"}{c.fresh ? ` · ${c.fresh} new` : ""}
      </Link>
    );
  };

  const expiry = (j: Job) => {
    if (j.status !== "active" || !j.expires_at) return null;
    const left = Math.ceil((new Date(j.expires_at).getTime() - Date.now()) / DAY);
    return (
      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        Expires on {fmtDate(new Date(j.expires_at))}
        {left <= 3 ? <span className="inline-flex items-center gap-1 rounded-full bg-featured/15 px-2 py-0.5 font-semibold text-ink"><AlertTriangle className="size-3" />Expires in {left} day{left === 1 ? "" : "s"}</span> : null}
      </p>
    );
  };

  const actions = (j: Job) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Actions for ${j.title}`}><MoreHorizontal className="size-4" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {j.status === "pending_approval" ? <DropdownMenuItem onClick={() => setPreview(j.id)}>Preview</DropdownMenuItem> : null}
        <DropdownMenuItem disabled={!editable(j)} onClick={() => setEdit(j)}><Pencil className="size-4" />Edit</DropdownMenuItem>
        <DropdownMenuItem asChild><Link to="/employer/prescreening/$jobId" params={{ jobId: j.id }}>Interview questions</Link></DropdownMenuItem>
        {j.status === "active" ? <DropdownMenuItem onClick={() => move.mutate({ j, to: "paused" })}><Pause className="size-4" />Pause</DropdownMenuItem> : null}
        {j.status === "paused" ? <DropdownMenuItem onClick={() => move.mutate({ j, to: "active" })}><Play className="size-4" />Resume</DropdownMenuItem> : null}
        {j.status === "draft" && j.post_type === "free" ? <DropdownMenuItem onClick={() => move.mutate({ j, to: "submit" })}><Send className="size-4" />Submit for review</DropdownMenuItem> : null}
        {unpaidPaidDraft(j) ? <DropdownMenuItem onClick={() => void payForJob(j.id)}><CreditCard className="size-4" />Pay & submit</DropdownMenuItem> : null}
        {j.status === "rejected" && j.paid_at ? <DropdownMenuItem onClick={() => move.mutate({ j, to: "submit" })}><Send className="size-4" />Resubmit for review (already paid)</DropdownMenuItem> : null}
        {j.status === "pending_approval" || j.status === "rejected" ? <DropdownMenuItem onClick={() => move.mutate({ j, to: "draft" })}><Pencil className="size-4" />Move to drafts</DropdownMenuItem> : null}
        {j.status === "active" ? <DropdownMenuItem asChild><Link to="/employer/applicants" search={{ job: j.id, view: "suggested" }}><Sparkles className="size-4" />Suggested candidates</Link></DropdownMenuItem> : null}
        <DropdownMenuItem asChild><Link to="/employer/recruit"><Sparkles className="size-4" />Find candidates with AI Recruit</Link></DropdownMenuItem>
        {j.status === "active" ? <DropdownMenuItem onSelect={() => shareJobOnWhatsApp(j, company.name)}><WhatsAppIcon className="text-wa-green" />Share on WhatsApp</DropdownMenuItem> : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={j.status === "closed" || j.status === "expired"} className="text-destructive focus:text-destructive" onClick={() => move.mutate({ j, to: "closed" })}><XCircle className="size-4" />Close</DropdownMenuItem>
        <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => { setDelBlocked(appCount(j) > 0); setDel(j); }}><Trash2 className="size-4" />Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const unpaidPaidDraft = (j: Job) => j.status === "draft" && (j.post_type === "standard" || j.post_type === "featured") && !j.paid_at;

  const title = (j: Job) => (
    <div className="min-w-0">
      <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
        {j.title}
        {j.post_type === "featured" ? <span className="inline-flex items-center gap-1 rounded-full bg-featured/15 px-2 py-0.5 text-[11px] font-semibold text-ink"><Star className="size-3 fill-featured text-featured" />Featured</span> : null}
        {j.paid_at && (j.post_type === "standard" || j.post_type === "featured") ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-match-strong px-2 py-0.5 text-[11px] font-semibold text-match-strong-foreground">Paid · {j.post_type === "featured" ? "Featured" : "Standard"}</span>
        ) : null}
        {j.is_demo ? <SampleTag /> : null}
        {interviewBadges.get(j.id) ? <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">{interviewBadges.get(j.id)}</span> : null}
      </p>
      <p className="text-xs text-muted-foreground">{j.city}, {j.state} · {labelOf(EMPLOYMENT, j.employment_type)} · Created {fmtDate(new Date(j.created_at))}</p>
      <div className="mt-2"><JobStatusTracker compact job={j} applicants={counts.get(j.id)?.total ?? appCount(j)} onEdit={() => setEdit(j)} /></div>
      {j.status === "pending_approval" ? <Button variant="link" size="sm" className="px-0" onClick={() => setPreview(j.id)}>Preview</Button> : null}
      {unpaidPaidDraft(j) ? (
        <p className="mt-2 flex flex-wrap items-center gap-2">
          <Button size="sm" loading={payingId === j.id} loadingText="Opening secure checkout…" onClick={() => void payForJob(j.id)}>
            <CreditCard className="size-4" />Pay & submit
          </Button>
          <span className="text-xs text-muted-foreground">Goes live after payment and review.</span>
        </p>
      ) : null}
      {expiry(j)}
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Your jobs"
        description={tabCounts.data ? `${tabCounts.data.Live} live or paused · ${Object.values(tabCounts.data).reduce((a, b) => a + b, 0)} total` : "Loading your jobs…"}
        action={<Button asChild variant="outline"><Link to="/employer/jobs/new"><Plus className="size-4" />New job</Link></Button>}
      />
      <Tabs value={tab} onValueChange={(v) => { if (JOB_TABS.includes(v as JobTab)) { setTab(v as JobTab); setPage(1); } }}><TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">{JOB_TABS.map((t) => <TabsTrigger key={t} value={t}>{t} <span className="nums ml-1 text-xs">{tabCounts.data?.[t] ?? "—"}</span></TabsTrigger>)}</TabsList></Tabs>

      {q.isLoading ? <TableSkeleton rows={4} /> : q.isError ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {friendlyError(q.error)} <Button size="sm" variant="outline" className="ml-2" onClick={() => void q.refetch()}>Try again</Button>
        </div>
      ) : !rows.length ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
          <p className="font-semibold text-ink">No jobs in {tab.toLowerCase()}</p>
          <Button asChild className="mt-4"><Link to="/employer/jobs/new">Post your job free</Link></Button>
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-border bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-background text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-semibold">Job</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 text-right font-semibold">Applicants</th>
                  <th className="px-3 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((j) => (
                  <tr data-paid-job={j.id} key={j.id} className={cn(j.status === "closed" && "opacity-60", highlight === j.id && "bg-primary/5 ring-2 ring-primary/20")}>
                    <td className="px-5 py-4">{title(j)}</td>
                    <td className="px-3 py-4"><StatusTag s={j.status} /></td>
                    <td className="px-3 py-4 text-right">{appsBtn(j)}</td>
                    <td className="px-3 py-4 text-right">{actions(j)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-3 md:hidden">
            {rows.map((j) => (
              <li data-paid-job={j.id} key={j.id} className={cn("rounded-xl border border-border bg-surface p-4", j.status === "closed" && "opacity-60", highlight === j.id && "bg-primary/5 ring-2 ring-primary/20")}>
                <div className="flex items-start justify-between gap-2">{title(j)}{actions(j)}</div>
                <div className="mt-3 flex items-center justify-between">
                  <StatusTag s={j.status} />
                  {appsBtn(j)}
                </div>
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

      <SectionBoundary label="edit job">
        <JobPreviewDialog jobId={preview} onClose={() => setPreview(null)} />
        <EditJobDialog job={edit} onClose={() => setEdit(null)} />
      </SectionBoundary>
      <AlertDialog open={!!del} onOpenChange={(v) => { if (!v) { setDel(null); setDelBlocked(false); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{delBlocked ? "This job has applicants" : "Delete this job?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {delBlocked ? "It can't be deleted, so applicants keep their history. You can close it instead — it stops taking applications." : "This can't be undone. Applicants will no longer see it."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            {delBlocked ? (
              <Button variant="destructive" disabled={del?.status === "closed"} onClick={() => { if (del) move.mutate({ j: del, to: "closed" }); setDel(null); setDelBlocked(false); }}>
                {del?.status === "closed" ? "Already closed" : "Close job"}
              </Button>
            ) : (
              <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={remove.isPending}
                onClick={(e) => { e.preventDefault(); if (del) remove.mutate(del); }}>
                {remove.isPending ? "Deleting…" : "Delete job"}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
