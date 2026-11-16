import { useState } from "react";
import { useSessionInfo } from "@/lib/auth";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { listUsersByRole, setSuspended, userDetails, type AdminUser } from "@/lib/db/admin";
import { AdminCredit, AdminPackPosts } from "./AdminCredit";
import { ConfirmDialog, DataList, FilterSelect, fmtDate, Pager, SearchBox } from "./AdminKit";

type Role = "candidate" | "employer";

export function AdminUsers({ role }: { role: Role }) {
  const { data: session } = useSessionInfo();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<AdminUser | null>(null);
  const [toggle, setToggle] = useState<AdminUser | null>(null);
  const list = useQuery({ queryKey: ["admin", "users", session?.userId, role, q, status, page], queryFn: () => listUsersByRole(role, q, page, status as "" | "active" | "suspended") });
  const rows = list.data?.rows ?? [];
  const details = useQuery({ queryKey: ["admin", "user", session?.userId, view?.id, role], queryFn: () => userDetails(view!.id, role), enabled: !!view });
  const title = role === "candidate" ? "Job seekers" : "Employers";

  return (
    <div className="space-y-4">
      <PageHeader title={title} description={`${list.data ? list.data.total : "…"} ${role === "candidate" ? "job seekers" : "hiring accounts"}`} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name or email" />
        <FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[["active", "Active"], ["suspended", "Suspended"]]} />
      </div>
      <DataList
        rows={rows} rowKey={(u) => u.id} onOpen={setView} loading={list.isLoading} error={list.error} empty="No accounts match."
        cols={[
          { label: "Name", render: (u) => <div><p className="font-medium text-ink">{u.full_name || "No name yet"}</p><p className="text-xs text-muted-foreground break-all">{u.email}</p></div> },
          { label: "Joined", className: "nums", render: (u) => fmtDate(u.created_at) },
          { label: "Status", render: (u) => u.suspended ? <Badge variant="danger">Suspended</Badge> : <Badge variant="success">Active</Badge> },
        ]}
        actions={(u) => (
          <>
            <Button size="sm" variant={u.suspended ? "outline" : "ghost"} className={u.suspended ? "h-7" : "h-7 text-destructive"} onClick={() => setToggle(u)}>{u.suspended ? "Unsuspend" : "Suspend"}</Button>
          </>
        )}
      />
      <Pager page={page} total={list.data?.total ?? 0} onPage={setPage} />

      <Sheet open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <SheetContent className="flex w-full flex-col sm:max-w-md">
          <SheetHeader><SheetTitle>{view?.full_name || "No name yet"}</SheetTitle><SheetDescription className="break-all">{view?.email}</SheetDescription></SheetHeader>
          <dl className="mt-4 flex-1 space-y-2 overflow-y-auto text-sm">
            <Item k="Phone" v={view?.phone || "—"} />
            <Item k="Joined" v={fmtDate(view?.created_at)} />
            <Item k="Status" v={view?.suspended ? "Suspended" : "Active"} />
            {details.isLoading ? <p className="text-muted-foreground">Loading…</p> : null}
            {details.data?.kind === "candidate" ? (
              <>
                <Item k="Headline" v={details.data.profile?.headline || "—"} />
                <Item k="Location" v={[details.data.profile?.city, details.data.profile?.state].filter(Boolean).join(", ") || "—"} />
                <Item k="Resume" v={details.data.profile?.resume_path ? "Uploaded" : "None"} />
                <Item k="Visible to employers" v={details.data.profile?.visible_to_employers ? "Yes" : "No"} />
                <Item k="Applications" v={details.data.applications} />
              </>
            ) : null}
            {details.data?.kind === "employer" ? (
              <>
                <Item k="Company" v={details.data.company ? <Link to="/companies/$slug" params={{ slug: details.data.company.slug }} className="text-primary">{details.data.company.name}</Link> : "Not set up yet"} />
                <Item k="Type" v={details.data.company ? (details.data.company.account_type === "agency" ? "Recruiting agency" : "Company") : "—"} />
                <Item k="Location" v={[details.data.company?.city, details.data.company?.state].filter(Boolean).join(", ") || "—"} />
                <Item k="Jobs" v={details.data.jobs} />
                {details.data.company ? <Item k="Credit" v={<AdminCredit userId={session?.userId} companyId={details.data.company.id} />} /> : null}
                {details.data.company ? <Item k="Pack posts" v={<AdminPackPosts companyId={details.data.company.id} />} /> : null}
              </>
            ) : null}
          </dl>
          {view ? <SheetFooter className="mt-4 border-t border-border pt-4 sm:justify-start"><Button variant={view.suspended ? "outline" : "destructive"} className="min-h-11" onClick={() => setToggle(view)}>{view.suspended ? "Unsuspend account" : "Suspend account"}</Button></SheetFooter> : null}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!toggle} onOpenChange={(o) => !o && setToggle(null)}
        title={toggle?.suspended ? `Unsuspend ${toggle?.full_name || toggle?.email}?` : `Suspend ${toggle?.full_name || toggle?.email}?`}
        description={toggle?.suspended ? "They'll be able to post and apply again." : "They'll see “Your account is paused, please contact support” and can't post or apply."}
        confirmLabel={toggle?.suspended ? "Unsuspend" : "Suspend"} loadingText={toggle?.suspended ? "Unsuspending…" : "Suspending…"} destructive={!toggle?.suspended}
        onConfirm={async () => {
          try {
            await setSuspended(toggle!.id, !toggle!.suspended);
            toast.success(toggle!.suspended ? "Account unsuspended." : "Account suspended.");
            setView(null);
            await qc.invalidateQueries({ queryKey: ["admin"] });
          } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong."); throw e; }
        }}
      />
    </div>
  );
}

function Item({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex gap-3"><dt className="w-36 shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0 flex-1 text-ink">{v}</dd></div>;
}
