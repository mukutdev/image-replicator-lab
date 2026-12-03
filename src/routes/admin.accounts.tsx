import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageContainer } from "@/components/app";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfirmDialog, DataList, SearchBox, fmtDate } from "@/components/admin/AdminKit";
import { ListState, useAdminId } from "@/components/admin/LiveAdmin";
import { ACCOUNT_ROLES, ROLE_LABEL, createAccount, findAccounts, setAccountRole, type AccountRole } from "@/lib/admin-accounts";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/accounts")({ head: () => pageHead("Admin · Accounts & roles", "Create accounts and change roles."), component: Page });

function Page() {
  const id = useAdminId();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<AccountRole>("employer");
  const key = ["admin", "accounts", id, q.trim()];
  const query = useQuery({ queryKey: key, queryFn: () => findAccounts(q), enabled: !!id && q.trim().length >= 2 });
  const create = useMutation({
    mutationFn: () => createAccount(email, name, role),
    onSuccess: (u) => { toast.success(`Account created. ${email.trim()} can now sign in with an email code.`); setEmail(""); setName(""); if (u?.email) setQ(u.email); },
    onError: (e) => toast.error((e as Error).message),
  });
  const change = useMutation({
    mutationFn: (v: { userId: string; role: AccountRole; enabled: boolean }) => setAccountRole(v.userId, v.role, v.enabled),
    onSuccess: (_u, v) => { toast.success(`${ROLE_LABEL[v.role]} role ${v.enabled ? "added" : "removed"}`); void qc.invalidateQueries({ queryKey: ["admin", "accounts", id] }); },
    onError: (e) => toast.error((e as Error).message),
  });
  const [grantAdmin, setGrantAdmin] = useState<{ id: string; label: string } | null>(null);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

  return (
    <PageContainer size="default" className="space-y-5">
      <PageHeader title="Accounts & roles" description="Create an account for someone, or find an account and change what it can do." />
      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="mb-4 font-semibold text-ink">Create account</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5"><Label htmlFor="acc-email">Email</Label><Input id="acc-email" type="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="acc-name">Full name (optional)</Label><Input id="acc-name" value={name} maxLength={100} onChange={e => setName(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Role</Label>
            <Select value={role} onValueChange={v => setRole(v as AccountRole)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ACCOUNT_ROLES.map(r => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}</SelectContent></Select>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">No password is needed. They sign in at the login page with an email code. Employers set up their company on first sign-in.</p>
        <Button className="mt-4" disabled={!validEmail} loading={create.isPending} loadingText="Creating…" onClick={() => create.mutate()}>Create account</Button>
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold text-ink">Change roles</h2>
        <SearchBox value={q} onChange={setQ} placeholder="Search by email or name" />
        {q.trim().length >= 2 ? <ListState loading={query.isLoading} error={query.error} retry={query.refetch} /> : null}
        {query.data ? <DataList rows={query.data} rowKey={r => r.id} empty="No accounts match." cols={[
          { label: "Account", render: r => <div><p className="font-medium text-ink">{r.full_name || "—"}</p><p className="break-all text-xs text-muted-foreground">{r.email}</p></div> },
          { label: "Joined", render: r => fmtDate(r.created_at) },
          ...ACCOUNT_ROLES.map(role => ({ label: ROLE_LABEL[role], render: (r: { id: string; roles: AccountRole[] }) => (
            <Switch aria-label={`${ROLE_LABEL[role]} role`} checked={r.roles.includes(role)} disabled={change.isPending}
              onCheckedChange={v => { if (role === "admin" && v) { setGrantAdmin({ id: r.id, label: (r as { email?: string | null }).email ?? "this account" }); return; } change.mutate({ userId: r.id, role, enabled: v }); }} />
          ) })),
        ]} /> : null}
      </section>
      <ConfirmDialog open={!!grantAdmin} onOpenChange={o => { if (!o) setGrantAdmin(null); }} title="Give full admin access?" description={`${grantAdmin?.label ?? ""} will be able to see and change everything in Admin.`} confirmLabel="Make admin" loadingText="Saving…"
        onConfirm={async () => { if (grantAdmin) { await change.mutateAsync({ userId: grantAdmin.id, role: "admin", enabled: true }); setGrantAdmin(null); } }} />
    </PageContainer>
  );
}
