import { useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Briefcase, ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { PageSkeleton } from "@/components/motion/Skeletons";
import { SectionBoundary } from "@/components/ui/section-boundary";
import { ClientDialog } from "@/components/employer/ClientDialog";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { agencyClientsOverviewQuery, deleteClient, setClientArchived, type AgencyClientOverview } from "@/lib/agency-clients";
import { friendlyError } from "@/lib/db/errors";
import { employerPlanQuery } from "@/lib/plans";

export const Route = createFileRoute("/employer/clients")({
  head: () => pageHead("Clients", "Organize the companies you hire for and the jobs you manage for them."),
  pendingMs: 0,
  pendingComponent: () => <PageSkeleton path="/employer/clients" />,
  errorComponent: ClientsError,
  component: ClientsPage,
});

function ClientsPage() {
  const { company, session } = Route.useRouteContext();
  if (company.account_type !== "agency") {
    return (
      <PageContainer size="narrow" className="space-y-3">
        <PageHeader title="Clients" />
        <p className="text-sm text-muted-foreground">Clients are for recruiting agency accounts.</p>
        <Button asChild variant="link" className="px-0"><Link to="/employer/company">Company profile</Link></Button>
      </PageContainer>
    );
  }
  return <AgencyPlanGate userId={session.userId}><AgencyClients userId={session.userId} companyId={company.id} /></AgencyPlanGate>;
}

/** Aron C21: Clients is part of the Agency plan (Premium includes everything in Agency). Other accounts see a short note instead. */
const CLIENT_PLANS = new Set(["recruiter_pro", "recruiter_agency"]);
function AgencyPlanGate({ userId, children }: { userId: string; children: React.ReactNode }) {
  const plan = useQuery(employerPlanQuery(userId));
  if (plan.isPending) return <PageSkeleton path="/employer/clients" />;
  const p = plan.data?.plan;
  const ok = !!p && CLIENT_PLANS.has(p.key) && ["active", "trialing", "past_due"].includes(p.status);
  if (ok || plan.isError) return <>{children}</>;
  return (
    <PageContainer size="narrow" className="space-y-3">
      <PageHeader title="Clients" />
      <p className="text-sm text-muted-foreground">The Clients page is part of the Agency plan. It lets you add the companies you hire for and post jobs for them.</p>
      <Button asChild className="w-fit"><Link to="/employer/billing">See the Agency plan</Link></Button>
    </PageContainer>
  );
}

function AgencyClients({ userId, companyId }: { userId: string; companyId: string }) {
  const { data: rows } = useSuspenseQuery(agencyClientsOverviewQuery(userId));
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<{ mode: "add" } | { mode: "edit"; client: AgencyClientOverview } | null>(null);
  const [del, setDel] = useState<AgencyClientOverview | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["employer", "agency-clients"] });

  const archive = useMutation({
    mutationFn: ({ client, archived }: { client: AgencyClientOverview; archived: boolean }) => setClientArchived(client.client_id, archived),
    onSuccess: (_d, { client, archived }) => { toast.success(archived ? `${client.name} archived` : `${client.name} restored`); void refresh(); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const remove = useMutation({
    mutationFn: (client: AgencyClientOverview) => deleteClient(client.client_id),
    onSuccess: (_d, client) => { toast.success(`${client.name} deleted`); setDel(null); void refresh(); },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const active = rows.filter((r) => !r.archived);
  const archived = rows.filter((r) => r.archived);

  return (
    <PageContainer size="default" className="space-y-5">
      <PageHeader title="Clients" description="The companies you hire for." action={<Button data-tour="clients-add" onClick={() => setDialog({ mode: "add" })}><Plus className="size-4" />Add client</Button>} />
      {!rows.length ? (
        <div className="border-y border-border py-12 text-center">
          <p className="font-semibold text-ink">Add the companies you hire for, then pick the client when you post a job.</p>
          <Button className="mt-3" onClick={() => setDialog({ mode: "add" })}><Plus className="size-4" />Add client</Button>
        </div>
      ) : (
        <ul data-tour="clients-list" className="grid gap-3 sm:grid-cols-2">
          {active.map((c) => <ClientCard key={c.client_id} client={c} onEdit={() => setDialog({ mode: "edit", client: c })} onArchive={() => archive.mutate({ client: c, archived: true })} onDelete={() => setDel(c)} />)}
        </ul>
      )}
      {archived.length ? (
        <section className="rounded-lg border border-border">
          <button type="button" aria-expanded={showArchived} onClick={() => setShowArchived((v) => !v)} className="flex w-full items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-ink">
            Archived <span className="nums text-muted-foreground">{archived.length}</span>
            <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", showArchived && "rotate-180")} />
          </button>
          {showArchived ? (
            <ul className="grid gap-3 border-t border-border p-3 sm:grid-cols-2">
              {archived.map((c) => <ClientCard key={c.client_id} client={c} archived onEdit={() => setDialog({ mode: "edit", client: c })} onArchive={() => archive.mutate({ client: c, archived: false })} onDelete={() => setDel(c)} />)}
            </ul>
          ) : null}
        </section>
      ) : null}
      <SectionBoundary label="client dialog">
        {dialog ? <ClientDialog companyId={companyId} client={dialog.mode === "edit" ? { id: dialog.client.client_id, company_id: companyId, name: dialog.client.name, notes: dialog.client.notes, archived_at: dialog.client.archived ? dialog.client.created_at : null, created_at: dialog.client.created_at } : undefined} onClose={() => setDialog(null)} /> : null}
      </SectionBoundary>
      <AlertDialog open={!!del} onOpenChange={(v) => { if (!v) setDel(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {del?.name}?</AlertDialogTitle>
            <AlertDialogDescription>Its jobs stay, they just won't have a client.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={remove.isPending} onClick={(e) => { e.preventDefault(); if (del) remove.mutate(del); }}>{remove.isPending ? "Deleting…" : "Delete client"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}

function ClientCard({ client, archived, onEdit, onArchive, onDelete }: {
  client: AgencyClientOverview;
  archived?: boolean;
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="flex flex-col rounded-lg border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 break-words font-semibold text-ink">{client.name}</h2>
        {archived ? <span className="shrink-0 rounded bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">Archived</span> : null}
      </div>
      {client.notes ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{client.notes}</p> : null}
      <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>Live jobs <span className="nums font-semibold text-ink">{client.jobs_live}</span></span>
        <span>All jobs <span className="nums font-semibold text-ink">{client.jobs_total}</span></span>
        <span>Applicants <span className="nums font-semibold text-ink">{client.applicants}</span></span>
        <span>New <span className="nums font-semibold text-ink">{client.new_applicants}</span></span>
        <span>Hired <span className="nums font-semibold text-ink">{client.hired}</span></span>
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-1 border-t border-border pt-3">
        <Button asChild size="sm" variant="outline"><Link to="/employer/jobs/new" search={{ client: client.client_id }}><Briefcase className="size-4" />Post a job for this client</Link></Button>
        <Button asChild size="sm" variant="ghost"><Link to="/employer/jobs" search={{ client: client.client_id }}>See jobs</Link></Button>
        <Button size="sm" variant="ghost" onClick={onEdit}><Pencil className="size-4" />Edit</Button>
        <Button size="sm" variant="ghost" onClick={onArchive}>{archived ? <><ArchiveRestore className="size-4" />Restore</> : <><Archive className="size-4" />Archive</>}</Button>
        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={onDelete}><Trash2 className="size-4" />Delete</Button>
      </div>
    </li>
  );
}

function ClientsError({ error }: { error: unknown }) {
  const router = useRouter();
  return <div role="alert" className="space-y-3 text-sm text-destructive"><p>{friendlyError(error)}</p><Button variant="outline" onClick={() => void router.invalidate()}>Try again</Button></div>;
}
