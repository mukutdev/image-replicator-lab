import { usePricing } from "@/config/plans";
import { employerName } from "@/lib/job-employer";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CreditCard, Mic, MoreHorizontal, Pause, Pencil, Play, Search, Send, Sparkles, Star, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { PageSkeleton, TableSkeleton } from "@/components/motion/Skeletons";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { SectionBoundary } from "@/components/ui/section-boundary";
import { EditJobDialog } from "@/components/employer/EditJobDialog";
import { WhatsAppIcon } from "@/components/jobsanytime/WhatsAppIcon";
import { shareJobOnWhatsApp } from "@/lib/share";
import { deleteJob, getJobById, setJobStatus, submitFreeJob, type EmployerStatusMove } from "@/lib/db/jobs";
import { DbFriendlyError, friendlyError, JOB_HAS_APPLICANTS } from "@/lib/db/errors";
import { EMPLOYMENT, labelOf } from "@/lib/employer-jobs";
import { confirmPayment, isPaymentPending, PAYMENT_PROCESSING, retryProductFor, startCheckout } from "@/lib/payments";
import { JobStatusTracker } from "@/components/employer/JobStatusTracker";
import { JobPreviewDialog } from "@/components/employer/JobPreviewDialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { employerDashboardQuery, employerTabCounts } from "@/lib/db/dashboards";
import { employerJobsPageQuery, getEmployerJobsTabAll, jobApplicationEmailsQuery, jobClosedDatesQuery, jobViewsQuery, jobExpiry, jobPageNumbers, jobPageParams, MANAGE_TABS, type EmployerJobRow as Job, type ManageTab, type ManageSort } from "@/lib/db/employer-jobs-page";
import { agencyClientsQuery, filterJobsByClient, jobClientMapQuery, parseClientParam } from "@/lib/agency-clients";
import { employerJobLabel, employerJobState } from "@/lib/job-status";

import { canUpgradeToFeatured, UPGRADE_CANCELED, UPGRADE_SUCCESS } from "@/lib/featured-upgrade";
import { useUpgradeCheckout, useUpgradeLabel } from "@/components/employer/UpgradeFeaturedButton";
import { FreePostOffer } from "@/components/employer/FreePostOffer";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/employer/jobs/")({
  head: () => pageHead("Jobs", "Manage your job posts and applicants."),
  validateSearch: (s: Record<string, unknown>): { tab?: ManageTab; page?: number; q?: string; sort?: ManageSort; highlight?: string; payment?: string; upgrade?: string; session_id?: string; job?: string; client?: string; offer?: string } => ({ ...jobPageParams({ tab: s["tab"], page: s["page"], q: s["q"], sort: s["sort"], highlight: s["highlight"] }),
    ...(typeof s["highlight"] === "string" ? { highlight: s["highlight"] } : {}),
    ...(typeof s["payment"] === "string" ? { payment: s["payment"] } : {}),
    ...(typeof s["upgrade"] === "string" ? { upgrade: s["upgrade"] } : {}),
    ...(typeof s["session_id"] === "string" ? { session_id: s["session_id"] } : {}),
    ...(typeof s["job"] === "string" ? { job: s["job"] } : {}),
    ...(typeof s["client"] === "string" ? { client: s["client"] } : {}),
    ...(typeof s["offer"] === "string" && /^[0-9a-f-]{36}$/i.test(s["offer"]) ? { offer: s["offer"] } : {}),
  }),
  loaderDeps: ({ search }) => jobPageParams(search),
  loader: async ({ context, deps }) => {
    const [, page] = await Promise.all([context.queryClient.ensureQueryData(employerDashboardQuery(context.session.userId)), context.queryClient.ensureQueryData(employerJobsPageQuery(context.session.userId, deps))]);
    const closedIds = page.jobs.filter(j => employerJobState(j) === "closed").map(j => j.id);
    if (closedIds.length) await context.queryClient.ensureQueryData(jobClosedDatesQuery(context.session.userId, closedIds));
  },
  errorComponent: JobsError,
  notFoundComponent: () => <p>No jobs found.</p>,
  pendingMs: 0,
  pendingComponent: () => <PageSkeleton path="/employer/jobs/" />,
  component: EmployerJobs,
});
const LABELS: Record<ManageTab, string> = { live: "Live", paused: "Paused", in_review: "In review", drafts: "Draft", closed: "Closed" };
const EMPTY: Record<ManageTab, string> = { live: "No live jobs yet.", paused: "No paused jobs.", in_review: "No jobs in review.", drafts: "No drafts. Start a new job post.", closed: "No closed jobs." };

function EmployerJobs() {
  const pricing = usePricing();
  const { company, session } = Route.useRouteContext();
  const { data: dashboard } = useSuspenseQuery(employerDashboardQuery(session.userId));
  const search = Route.useSearch();
  const params = jobPageParams(search);
  const isAgency = company.account_type === "agency";
  const clients = useQuery({ ...agencyClientsQuery(session.userId, company.id), enabled: isAgency });
  const jobClients = useQuery({ ...jobClientMapQuery(session.userId, company.id), enabled: isAgency });
  const clientById = useMemo(() => new Map((clients.data ?? []).map((c) => [c.id, c.name])), [clients.data]);
  const clientFilter = isAgency ? parseClientParam(search.client, [...clientById.keys()]) : "all";
  const filtered = useQuery({
    queryKey: ["employer", "jobs", "page", session.userId, params, "client", clientFilter],
    queryFn: async () => {
      const all = await getEmployerJobsTabAll(params);
      const map = jobClients.data ?? {};
      const matching = filterJobsByClient(all, map, clientFilter);
      const offset = (params.page - 1) * 20;
      return { total: matching.length, limit: 20, offset, jobs: matching.slice(offset, offset + 20) };
    },
    enabled: isAgency && clientFilter !== "all" && !!jobClients.data,
  });
  const page = useSuspenseQuery(employerJobsPageQuery(session.userId, params));
  const filtering = clientFilter !== "all";
  const data = filtering ? (filtered.data ?? { total: 0, limit: 20, offset: (params.page - 1) * 20, jobs: [] }) : page.data;
  const closedIds = useMemo(() => data.jobs.filter(j => employerJobState(j) === "closed").map(j => j.id), [data.jobs]);
  const { data: closedDates } = useQuery(jobClosedDatesQuery(session.userId, closedIds));
  const { data: appEmails } = useQuery(jobApplicationEmailsQuery(session.userId, data.jobs.map(x => x.id)));
  const { data: views } = useQuery(jobViewsQuery(session.userId, data.jobs.filter(x => !["draft", "pending_approval"].includes(x.status)).map(x => x.id)));
  const qc = useQueryClient();
  const navigate = useNavigate({ from: Route.fullPath });
  // Free-post follow-up email (Jan 1): ?offer=<job id> opens the same Blast offer shown after posting. The server checks the job.
  const closeOffer = () => void navigate({ search: ({ offer: _o, ...rest }) => rest, replace: true });
  const [text, setText] = useState(params.q);
  const [highlight, setHighlight] = useState(search.highlight);
  const [preview, setPreview] = useState<string | null>(null);
  const [edit, setEdit] = useState<Job | null>(null);
  const [del, setDel] = useState<Job | null>(null);
  const [delBlocked, setDelBlocked] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const change = (patch: Partial<typeof params> & { client?: string | undefined }) => void navigate({ search: prev => {
    const merged = { ...prev, ...patch };
    if (patch.client === undefined) { const { client: _drop, ...rest } = merged; return rest; }
    return merged;
  } });
  useEffect(() => { setText(params.q); }, [params.q]);
  useEffect(() => {
    if (text === params.q) return;
    const timer = setTimeout(() => change({ q: text, page: 1 }), 300);
    return () => clearTimeout(timer);
  }, [text, params.q]);
  useEffect(() => {
    if (!highlight || !data.jobs.some(j => j.id === highlight)) return;
    document.querySelector(`[data-paid-job="${CSS.escape(highlight)}"]`)?.scrollIntoView({ block: "center", behavior: "instant" });
    const timer = setTimeout(() => setHighlight(undefined), 3000);
    return () => clearTimeout(timer);
  }, [highlight, data.jobs]);
  const handledReturn = useRef(false);
  useEffect(() => {
    if (handledReturn.current || !search.payment) return;
    handledReturn.current = true;
    if (search.payment === "success") void navigate({ to: "/employer/payment/success", search: { ...(search.session_id ? { session_id: search.session_id } : {}), ...(search.job ? { job: search.job } : {}) }, replace: true });
    else if (search.payment === "canceled") void navigate({ to: "/employer/payment/canceled", search: search.job ? { job: search.job } : {}, replace: true });
    else void navigate({ search: { tab: "live", page: 1, q: "", sort: "newest" }, replace: true });
  }, [search.payment]);
  const handledUpgrade = useRef(false);
  useEffect(() => {
    if (handledUpgrade.current || !search.upgrade) return;
    handledUpgrade.current = true;
    const clean = () => void navigate({ search: ({ upgrade: _u, session_id: _s, ...rest }) => rest, replace: true });
    if (search.upgrade === "canceled") { toast.info(UPGRADE_CANCELED); clean(); return; }
    if (search.upgrade !== "success" || !search.session_id) { clean(); return; }
    toast.loading(PAYMENT_PROCESSING, { id: "payment-processing" });
    confirmPayment(search.session_id)
      .then(() => toast.success(UPGRADE_SUCCESS))
      .catch((e) => isPaymentPending(e) ? toast.info(e.message, { duration: 15000 }) : toast.error(e instanceof Error ? e.message : "We couldn't confirm your payment. Please try again."))
      .finally(() => { toast.dismiss("payment-processing"); void qc.invalidateQueries({ queryKey: ["employer"] }); clean(); });
  }, [search.upgrade, search.session_id]);
  const upgradeLabel = useUpgradeLabel();
  const upgrade = useUpgradeCheckout();
  const refresh = () => qc.invalidateQueries({ queryKey: ["employer"] });
  const move = useMutation({
    mutationFn: ({ j, to }: { j: Job; to: EmployerStatusMove | "submit" }) => to === "submit" ? submitFreeJob(j.id) : setJobStatus(j.id, to),
    onSuccess: (_d, { j, to }) => { toast.success(to === "paused" ? `${j.title} paused` : to === "active" ? `${j.title} is live again` : to === "closed" ? `${j.title} closed` : to === "submit" ? "Submitted for review" : `${j.title} moved to drafts`); void refresh(); },
    onError: e => toast.error(friendlyError(e)),
  });
  const [ask, setAsk] = useState<{ j: Job; to: "paused" | "closed" } | null>(null);
  const remove = useMutation({ mutationFn: (j: Job) => deleteJob(j.id),
    onSuccess: (_d, j) => { toast.success(`${j.title} deleted`); setDel(null); void refresh(); },
    onError: e => { if (e instanceof DbFriendlyError && e.message === JOB_HAS_APPLICANTS) setDelBlocked(true); else toast.error(friendlyError(e)); },
  });
  const payForJob = async (j: Job) => {
    if (payingId) return;
    setPayingId(j.id);
    try {
      const job = await getJobById(j.id);
      const url = await startCheckout(j.id, await retryProductFor(j.id, job?.post_type), window.location.origin);
      window.location.assign(url);
    } catch (e) { toast.error(friendlyError(e)); setPayingId(null); }
  };
  const counts = employerTabCounts(dashboard);
  const tabCounts = { live: counts.Live, paused: counts.Paused, in_review: counts["In review"], drafts: counts.Draft, closed: counts.Closed };
  const pages = Math.max(1, Math.ceil(data.total / 20));
  useEffect(() => { if (params.page > pages) change({ page: pages }); }, [params.page, pages]);
  const unpaid = (j: Job) => j.status === "draft" && ["standard", "featured"].includes(j.post_type) && !j.paid;
  const closed = (j: Job) => j.expired || j.status === "closed" || j.status === "expired";
  const actions = (j: Job) => <DropdownMenu>
    <DropdownMenuTrigger asChild><Button data-tour="jobs-actions" variant="ghost" size="icon" aria-label={`Actions for ${j.title}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      {j.status === "active" ? <DropdownMenuItem asChild><Link preload={false} to="/jobs/$slug" params={{ slug: j.slug }}>View live job</Link></DropdownMenuItem> : <DropdownMenuItem onClick={() => setPreview(j.id)}>View job</DropdownMenuItem>}
      <DropdownMenuItem disabled={closed(j)} onClick={() => setEdit(j)}><Pencil className="size-4" />Edit</DropdownMenuItem>
      <DropdownMenuItem asChild><Link to="/employer/prescreening/$jobId" params={{ jobId: j.id }}><Mic className="size-4" />{j.interview_mode === "off" && !closed(j) ? "Add screening questions" : "Candidate screening"}</Link></DropdownMenuItem>
      {j.status === "active" || j.status === "paused" ? <DropdownMenuItem asChild><Link data-tour="jobs-suggested" to="/employer/applicants" search={{ job: j.id, view: "suggested" }}><Sparkles className="size-4" />Suggested candidates</Link></DropdownMenuItem> : null}
      {j.status === "active" ? <DropdownMenuItem onClick={() => setAsk({ j, to: "paused" })}><Pause className="size-4" />Pause</DropdownMenuItem> : null}
      {j.status === "paused" ? <DropdownMenuItem onClick={() => move.mutate({ j, to: "active" })}><Play className="size-4" />Resume</DropdownMenuItem> : null}
      {j.status === "draft" && j.post_type === "free" ? <DropdownMenuItem onClick={() => move.mutate({ j, to: "submit" })}><Send className="size-4" />Submit for review</DropdownMenuItem> : null}
      {canUpgradeToFeatured(j) ? <DropdownMenuItem data-tour="jobs-upgrade" disabled={!!upgrade.busyId} onClick={() => void upgrade.start(j.id)}><Star className="size-4 fill-featured text-featured" />{upgrade.busyId === j.id ? "Opening checkout…" : upgradeLabel}</DropdownMenuItem> : null}
      {unpaid(j) ? <DropdownMenuItem onClick={() => void payForJob(j)}><CreditCard className="size-4" />Finish payment</DropdownMenuItem> : null}
      {j.status === "rejected" && j.paid ? <DropdownMenuItem onClick={() => move.mutate({ j, to: "submit" })}>Resubmit for review (already paid)</DropdownMenuItem> : null}
      {j.status === "pending_approval" || j.status === "rejected" ? <DropdownMenuItem onClick={() => move.mutate({ j, to: "draft" })}>Move to drafts</DropdownMenuItem> : null}
      {j.status === "active" ? <DropdownMenuItem onSelect={() => void getJobById(j.id).then(job => { if (job) shareJobOnWhatsApp(job, employerName(job, company.name)); }).catch(e => toast.error(friendlyError(e)))}><WhatsAppIcon className="text-wa-green" />Share on WhatsApp</DropdownMenuItem> : null}
      <DropdownMenuSeparator />
      <DropdownMenuItem disabled={closed(j)} className="text-destructive focus:text-destructive" onClick={() => setAsk({ j, to: "closed" })}><XCircle className="size-4" />Close</DropdownMenuItem>
      <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => { setDelBlocked(j.applicants > 0); setDel(j); }}><Trash2 className="size-4" />Delete</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
  const primary = (j: Job) => {
    if (closed(j) || j.status === "pending_approval") return <Button size="sm" variant="outline" onClick={() => setPreview(j.id)}>View</Button>;
    if (j.status === "draft" || j.status === "rejected") return <Button size="sm" onClick={() => setEdit(j)}>{j.status === "draft" ? "Continue" : "Fix and resubmit"}</Button>;
    return <Button asChild size="sm"><Link to="/employer/applicants" search={{ job: j.id }}>View applicants</Link></Button>;
  };
  return <PageContainer size="wide" className="space-y-5">
    <PageHeader title="Jobs" description={`${counts.Live} live · ${Object.values(counts).reduce((a, b) => a + b, 0)} total`} />
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Search your jobs" placeholder="Search your jobs" value={text} onChange={e => setText(e.target.value)} className="pl-9" /></div>
      <Select value={params.sort} onValueChange={v => change({ sort: v as ManageSort, page: 1 })}><SelectTrigger aria-label="Sort jobs" className="w-full sm:w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="newest">Newest</SelectItem><SelectItem value="applicants">Most applicants</SelectItem><SelectItem value="expiring">Expiring soon</SelectItem></SelectContent></Select>
      {isAgency ? (
        <Select value={clientFilter} onValueChange={v => change({ client: v === "all" ? undefined : v, page: 1 })}>
          <SelectTrigger aria-label="Filter by client" className="w-full sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All clients</SelectItem>
            <SelectItem value="none">No client</SelectItem>
            {(clients.data ?? []).map(c => <SelectItem key={c.id} value={c.id}>{c.name}{c.archived_at ? " (archived)" : ""}</SelectItem>)}
          </SelectContent>
        </Select>
      ) : null}
    </div>
    <Tabs value={params.tab} onValueChange={v => change({ tab: v as ManageTab, page: 1 })}><TabsList data-tour="jobs-status" className="flex h-auto w-full flex-wrap justify-start gap-1">{MANAGE_TABS.map(t => <TabsTrigger key={t} value={t}>{LABELS[t]} <span className="nums ml-1 text-xs">{tabCounts[t]}</span></TabsTrigger>)}</TabsList></Tabs>
    {filtering && !filtered.data ? <TableSkeleton rows={4} /> : !data.jobs.length ? <div className="border-y border-border py-12 text-center"><p className="font-semibold text-ink">{params.q ? "No jobs match your search." : EMPTY[params.tab]}</p>{params.q ? <Button variant="link" onClick={() => { setText(""); change({ q: "", page: 1 }); }}>Clear search</Button> : <Button asChild variant="link" className="mt-2"><Link to="/employer/jobs/new">Post a job</Link></Button>}</div> : <>
      <ul data-tour="jobs-list" className="space-y-3">{data.jobs.map(j => {
        const expiry = jobExpiry({ ...j, closed_at: closedDates?.[j.id] ?? null });
        return <li key={j.id} data-paid-job={j.id} className={cn("rounded-lg border border-border bg-surface p-4 sm:p-5", highlight === j.id && "ring-2 ring-primary/30")}>
          <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_300px_auto] xl:items-center">
            <div className="min-w-0">
              <div className="flex items-start justify-between gap-3"><Link to="/employer/applicants" search={{ job: j.id }} className="min-w-0 break-words font-semibold text-ink hover:text-primary">{j.title}</Link><StatusPill job={j} className="shrink-0" /></div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                <span className={cn("inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-muted-foreground", j.post_type === "featured" && "bg-featured/15 text-ink")}>{j.post_type === "featured" ? <><Star className="size-3 fill-featured text-featured" />{pricing.posts.featured.name}</> : j.post_type === "trial" ? "Trial" : j.post_type === "free" ? "Free" : j.post_type === "plan" ? "Plan" : pricing.posts.standard.name}</span>
                {j.interview_mode !== "off" ? <span className="rounded bg-muted px-2 py-0.5 text-muted-foreground">{`Screening · ${j.interviews_done} done`}</span> : null}
                {j.status === "paused" ? <span className="rounded bg-muted px-2 py-0.5 text-muted-foreground">Paused</span> : null}
                {isAgency && jobClients.data?.[j.id] && clientById.get(jobClients.data[j.id]!) ? <span className="rounded bg-primary/10 px-2 py-0.5 text-primary">{clientById.get(jobClients.data[j.id]!)}</span> : null}
              </div>
              <p className={cn("mt-2 text-xs leading-relaxed text-muted-foreground", expiry.urgent && "text-warning")}>{[j.city, j.state].filter(Boolean).join(", ")} · {labelOf(EMPLOYMENT, j.employment_type)}{expiry.text ? ` · ${expiry.text}` : ""}</p>
              {appEmails?.[j.id] ? <p className="mt-1 break-all text-xs text-muted-foreground">Applications emailed to <span className="font-medium text-ink">{appEmails[j.id]}</span></p> : null}
            </div>
            <div data-tour="jobs-applicants" className="flex flex-wrap gap-x-6 gap-y-2 xl:border-l xl:border-border xl:pl-6">{views && j.id in views ? <Stat label="Views" value={views[j.id] ?? 0} /> : null}<Stat label="Applicants" value={j.applicants} extra={j.applicants_new ? `+${j.applicants_new} new` : undefined} />{j.waiting > 0 ? <Stat label="Waiting 7+ days" value={j.waiting} warning /> : null}{j.interview_mode !== "off" ? <Stat label="Screenings done" value={j.interviews_done} /> : null}</div>
            <div className="flex items-center justify-end gap-2">{primary(j)}{actions(j)}</div>
          </div>
          {["draft", "pending_approval", "rejected"].includes(j.status) ? <div className="mt-4 border-t border-border pt-3"><JobStatusTracker compact stepsOnly job={{ ...j, paid_at: j.paid ? j.created_at : null }} />{j.status === "rejected" && j.rejection_reason ? <p className="mt-2 whitespace-pre-line text-sm text-destructive">{j.rejection_reason}</p> : null}{unpaid(j) ? <Button size="sm" variant="link" className="mt-1 px-0" loading={payingId === j.id} onClick={() => void payForJob(j)}><CreditCard className="size-4" />Finish payment</Button> : null}</div> : null}
        </li>;
      })}</ul>
      <div className="flex flex-col items-center justify-between gap-3 text-sm sm:flex-row"><p className="nums text-muted-foreground">Showing {data.offset + 1}–{data.offset + data.jobs.length} of {data.total}</p><nav aria-label="Job pages" className="flex flex-wrap items-center justify-center gap-1"><Button size="sm" variant="outline" disabled={params.page <= 1} onClick={() => change({ page: params.page - 1 })}>Previous</Button>{jobPageNumbers(params.page, pages).map((n, i, ns) => <span key={n} className="flex items-center gap-1">{i > 0 && n > (ns[i - 1] ?? 0) + 1 ? <span className="px-1 text-muted-foreground">…</span> : null}<Button size="sm" variant={n === params.page ? "default" : "ghost"} aria-current={n === params.page ? "page" : undefined} onClick={() => change({ page: n })}>{n}</Button></span>)}<Button size="sm" variant="outline" disabled={params.page >= pages} onClick={() => change({ page: params.page + 1 })}>Next</Button></nav></div>
    </>}
    <Dialog open={!!search.offer} onOpenChange={v => { if (!v) closeOffer(); }}><DialogContent className="max-w-lg"><DialogTitle className="sr-only">Get more applicants for your free post</DialogTitle>{search.offer ? <FreePostOffer jobId={search.offer} onSkip={closeOffer} /> : null}</DialogContent></Dialog>
    <SectionBoundary label="edit job"><JobPreviewDialog jobId={preview} onClose={() => setPreview(null)} /><EditJobDialog job={edit} onClose={() => setEdit(null)} /></SectionBoundary>
    <AlertDialog open={!!ask} onOpenChange={v => { if (!v) setAsk(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{ask?.to === "closed" ? "Close this job?" : "Pause this job?"}</AlertDialogTitle><AlertDialogDescription>{ask?.to === "closed" ? "It stops taking applications and is removed from job search. Applicants keep their history." : "It's hidden from job seekers until you resume it."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className={ask?.to === "closed" ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined} onClick={() => { if (ask) move.mutate(ask); setAsk(null); }}>{ask?.to === "closed" ? "Close job" : "Pause job"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={!!del} onOpenChange={v => { if (!v) { setDel(null); setDelBlocked(false); } }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{delBlocked ? "This job has applicants" : "Delete this job?"}</AlertDialogTitle><AlertDialogDescription>{delBlocked ? "It can't be deleted, so applicants keep their history. You can close it instead — it stops taking applications." : "This can't be undone. Applicants will no longer see it."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel>{delBlocked ? <Button variant="destructive" disabled={del?.status === "closed"} onClick={() => { if (del) move.mutate({ j: del, to: "closed" }); setDel(null); setDelBlocked(false); }}>Close job</Button> : <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={remove.isPending} onClick={e => { e.preventDefault(); if (del) remove.mutate(del); }}>{remove.isPending ? "Deleting…" : "Delete job"}</AlertDialogAction>}</AlertDialogFooter></AlertDialogContent></AlertDialog>
  </PageContainer>;
}
function Stat({ label, value, extra, warning }: { label: string; value: number; extra?: string | undefined; warning?: boolean }) {
  return <div className={cn("min-w-0", warning && "text-warning")}><p className={cn("whitespace-nowrap text-[11px] text-muted-foreground", warning && "text-warning")}>{label}</p><p className="nums mt-0.5 flex flex-wrap items-baseline gap-1.5 text-lg font-semibold">{value}{extra ? <span className="text-xs font-medium text-primary">{extra}</span> : null}</p></div>;
}
function StatusPill({ job, className }: { job: Job; className?: string }) {
  return <span className={cn("inline-flex shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", job.status === "active" && !job.expired ? "bg-match-strong text-match-strong-foreground" : job.status === "rejected" ? "bg-destructive/10 text-destructive" : job.status === "pending_approval" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground", className)}>{employerJobLabel(job)}</span>;
}

function JobsError({ error }: { error: unknown }) {
  const router = useRouter();
  return <div role="alert" className="space-y-3 text-sm text-destructive"><p>{friendlyError(error)}</p><Button variant="outline" onClick={() => void router.invalidate()}>Try again</Button></div>;
}
