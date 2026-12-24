import { AdminCandidateProfile } from "./AdminCandidateProfile";
import { CandidateAvatar, CandidateAvatars } from "@/components/jobsanytime/CandidateAvatar";
import { useState } from "react";
import { useSessionInfo } from "@/lib/auth";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { hiringNeedsFor, listUsersByRole, removeUser, removeUserMessage, setSuspended, userDetails, type AdminUser } from "@/lib/db/admin";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { AdminCredit, AdminPackPosts } from "./AdminCredit";
import { AdminCompanyPrices } from "./AdminCompanyPrices";
import { AdminGivenPlan } from "./AdminGivenPlan";
import { AdminCompanyLogo } from "./AdminCompanyLogo";
import { ConfirmDialog, DataList, FilterSelect, fmtDate, Pager, SearchBox } from "./AdminKit";
import { AdminResume } from "./AdminResume";

type Role = "candidate" | "employer";
/** "Hiring need: 3 · Nov 23, 2026" from the employer's "How many employees?" answer. */
export function hiringNeedLabel(n: number, at: string | null) { return `Hiring need: ${n}${at ? ` · ${fmtDate(at)}` : ""}`; }

export function AdminUsers({ role, initialQuery = "" }: { role: Role; initialQuery?: string }) {
  const { data: session } = useSessionInfo();
  const qc = useQueryClient();
  const [q, setQ] = useState(initialQuery);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<AdminUser | null>(null);
  const [toggle, setToggle] = useState<AdminUser | null>(null);
  const [removing, setRemoving] = useState<AdminUser | null>(null);
  // Never offer Remove for admins or for yourself.
  const canRemove = (u: AdminUser) => !u.removed_at && !u.is_admin && u.id !== session?.userId;
  const shownName = (u: AdminUser | null) => u?.removed_at ? "Removed user" : u?.full_name || "No name yet";
  const list = useQuery({ queryKey: ["admin", "users", session?.userId, role, q, status, page], queryFn: () => listUsersByRole(role, q, page, status as "" | "active" | "suspended" | "removed") });
  const rows = list.data?.rows ?? [];
  const needs = useQuery({ queryKey: ["admin", "hiring-needs", session?.userId, rows.map((u) => u.id).join(",")], queryFn: () => hiringNeedsFor(rows.map((u) => u.id)), enabled: role === "employer" && rows.length > 0 });
  const details = useQuery({ queryKey: ["admin", "user", session?.userId, view?.id, role], queryFn: () => userDetails(view!.id, role), enabled: !!view });
  const title = role === "candidate" ? "Job seekers" : "Employers";

  return (
    <CandidateAvatars ids={role === "candidate" ? [...rows.map(u => u.id), ...(view ? [view.id] : [])] : []}>
    <div className="space-y-4">
      <PageHeader title={title} description={`${list.data ? list.data.total : "…"} ${role === "candidate" ? "job seekers" : "hiring accounts"}`} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <div data-tour="admin-user-search" className="min-w-0 flex-1"><SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name or email" /></div>
        <div data-tour="admin-user-status"><FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[["active", "Active"], ["suspended", "Suspended"], ["removed", "Removed"]]} /></div>
      </div>
      <div data-tour="admin-user-list"><DataList
        rows={rows} rowKey={(u) => u.id} onOpen={setView} loading={list.isLoading} error={list.error} empty="No accounts match."
        cols={[
          { label: "Name", render: (u) => <div>{role === "candidate" ? <CandidateAvatar userId={u.id} name={shownName(u)} className="mb-2" /> : null}<p className={u.removed_at ? "font-medium text-muted-foreground" : "font-medium text-ink"}>{shownName(u)}</p>{u.removed_at ? null : <p className="text-xs text-muted-foreground break-all">{u.email}</p>}{needs.data?.[u.id] ? <p className="mt-1 text-xs font-medium text-ink">{hiringNeedLabel(needs.data[u.id]!.n, needs.data[u.id]!.at)}</p> : null}</div> },
          { label: "Joined", className: "nums", render: (u) => fmtDate(u.created_at) },
          { label: "Status", render: (u) => u.removed_at ? <Badge variant="secondary" className="whitespace-nowrap">Removed {fmtDate(u.removed_at)}</Badge> : u.suspended ? <Badge variant="danger">Suspended</Badge> : <Badge variant="success">Active</Badge> },
        ]}
        actions={(u) => u.removed_at ? null : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button data-tour="admin-user-actions" size="icon" variant="ghost" className="size-8" aria-label={`Actions for ${shownName(u)}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setToggle(u)}>{u.suspended ? "Activate" : "Suspend"}</DropdownMenuItem>
              {canRemove(u) ? <><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => setRemoving(u)} className="text-destructive focus:text-destructive">Remove user</DropdownMenuItem></> : null}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      /></div>
      <Pager page={page} total={list.data?.total ?? 0} onPage={setPage} />

      <Sheet open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <SheetContent className={role === "candidate" ? "flex w-full flex-col overflow-hidden rounded-none bg-background p-4 sm:max-w-5xl sm:rounded-l-2xl sm:p-6 [&>button]:z-10" : "flex w-full flex-col sm:max-w-md"}>
          {role === "candidate" && view ? <><SheetHeader className="sr-only"><SheetTitle>{shownName(view)}</SheetTitle><SheetDescription>Job seeker account details</SheetDescription></SheetHeader><div className="min-h-0 flex-1 overflow-y-auto pt-7"><AdminCandidateProfile user={view} details={details.data?.kind === "candidate" ? details.data : undefined} loading={details.isLoading} error={details.error} /></div></> : <>
          <SheetHeader><SheetTitle>{shownName(view)}</SheetTitle><SheetDescription className="break-all">{view?.removed_at ? `Removed ${fmtDate(view.removed_at)}` : view?.email}</SheetDescription></SheetHeader>
          <dl className="mt-4 flex-1 space-y-2 overflow-y-auto text-sm">
            <Item k="Phone" v={view?.phone || "—"} />
            <Item k="Joined" v={fmtDate(view?.created_at)} />
            <Item k="Status" v={view?.removed_at ? <Badge variant="secondary">Removed {fmtDate(view.removed_at)}</Badge> : view?.suspended ? "Suspended" : "Active"} />
            {details.isLoading ? <p className="text-muted-foreground">Loading…</p> : null}
            {details.data?.kind === "employer" ? (
              <>
                <Item k="Company" v={details.data.company ? <Link to="/companies/$slug" params={{ slug: details.data.company.slug }} className="text-primary">{details.data.company.name}</Link> : "Not set up yet"} />
                <Item k="Type" v={details.data.company ? (details.data.company.account_type === "agency" ? "Recruiting agency" : "Company") : "—"} />
                <Item k="Location" v={[details.data.company?.city, details.data.company?.state].filter(Boolean).join(", ") || "—"} />
                {details.data.company && !view?.removed_at ? <Item k="Logo" v={<AdminCompanyLogo key={details.data.company.id} companyId={details.data.company.id} companyName={details.data.company.name} logoUrl={details.data.company.logo_url ?? null} />} /> : null}
                <Item k="Jobs" v={details.data.jobs} />
                {details.data.company?.trial_started_at ? <>
                  <Item k="Trial started" v={fmtDate(details.data.company.trial_started_at)} />
                  <Item k="Trial ends" v={fmtDate(details.data.company.trial_ends_at)} />
                  <Item k="Trial positions" v={details.data.company.trial_positions ?? "—"} />
                </> : null}
                {details.data.company?.hiring_headcount != null ? <Item k="Hiring need" v={hiringNeedLabel(details.data.company.hiring_headcount, details.data.company.hiring_headcount_at)} /> : null}
                {details.data.company && !view?.removed_at ? (
                  <div data-tour="admin-employer-offer" className="mt-4 space-y-2 rounded-lg border border-border bg-background p-3">
                    <p className="font-semibold text-ink">Special offer for this employer</p>
                    <p className="text-xs text-muted-foreground">Give free interview credit or free job posts, or set special prices for this employer.</p>
                    <Item k="Interview credit" v={<AdminCredit userId={session?.userId} companyId={details.data.company.id} />} />
                    <Item k="Free job posts" v={<AdminPackPosts companyId={details.data.company.id} />} />
                    <Item k="Custom prices" v={<AdminCompanyPrices userId={session?.userId} companyId={details.data.company.id} />} />
                    <Item k="Plan given by you" v={<AdminGivenPlan userId={session?.userId} companyId={details.data.company.id} />} />
                  </div>
                ) : null}
              </>
            ) : null}
          </dl></>}
          {view && !view.removed_at ? (
            <SheetFooter className="mt-4 flex-col gap-2 border-t border-border pt-4 sm:flex-col sm:justify-start sm:space-x-0">
              <Button variant={view.suspended ? "outline" : "destructive"} className="min-h-11" onClick={() => setToggle(view)}>{view.suspended ? "Activate account" : "Suspend account"}</Button>
              {canRemove(view) ? <Button variant="ghost" className="min-h-11 text-destructive hover:text-destructive" onClick={() => setRemoving(view)}>Remove user</Button> : null}
            </SheetFooter>
          ) : null}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing?.full_name || removing?.email || "this user"}?`}
        description="This permanently removes the account. They can't sign in again, their name, email and phone are erased, their resume and job seeker profile are deleted, open applications are withdrawn, and their jobs are closed if no one else is on their company team. Payment records are kept for your books. This can't be undone."
        reason="Reason (required)" reasonRequired reasonMin={5} reasonMax={300} typeWord="REMOVE"
        confirmLabel="Remove user" loadingText="Removing…" destructive
        onConfirm={async (reason) => {
          try {
            const r = await removeUser(removing!.id, reason);
            toast.success(removeUserMessage(r));
            setView(null);
            await qc.invalidateQueries({ queryKey: ["admin"] });
          } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong."); throw e; }
        }}
      />

      <ConfirmDialog
        open={!!toggle} onOpenChange={(o) => !o && setToggle(null)}
        title={toggle?.suspended ? `Activate ${toggle?.full_name || toggle?.email}?` : `Suspend ${toggle?.full_name || toggle?.email}?`}
        description={toggle?.suspended ? "They'll be able to post and apply again." : "They'll see “Your account is paused, please contact support” and can't post or apply."}
        confirmLabel={toggle?.suspended ? "Activate" : "Suspend"} loadingText={toggle?.suspended ? "Activating…" : "Suspending…"} destructive={!toggle?.suspended}
        onConfirm={async () => {
          try {
            await setSuspended(toggle!.id, !toggle!.suspended);
            toast.success(toggle!.suspended ? "Account activated." : "Account suspended.");
            setView(null);
            await qc.invalidateQueries({ queryKey: ["admin"] });
          } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong."); throw e; }
        }}
      />
    </div>
    </CandidateAvatars>
  );
}

function Item({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex gap-3"><dt className="w-36 shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0 flex-1 text-ink">{v}</dd></div>;
}
