import { useState } from "react";
import { Eye, Pencil, RotateCcw, ShieldBan, Star, CheckCircle2, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { RowAction } from "./AdminTable";
import { ReasonDialog, type ReasonRequest } from "./ReasonDialog";
import { logAction } from "@/lib/audit-log";
import type { RowStatus } from "@/mocks";

/** Row actions for candidate and employer accounts. */
export function useMemberActions<T extends { id: string; status: RowStatus }>(name: (r: T) => string) {
  const [req, setReq] = useState<ReasonRequest | null>(null);
  const actions: RowAction<T>[] = [
    { label: "View", icon: Eye, run: () => {} },
    { label: "Edit", icon: Pencil, show: (r) => r.status !== "deleted", run: () => toast("Editing opens in a later step") },
    {
      label: "Suspend", icon: ShieldBan, destructive: true, show: (r) => r.status !== "suspended" && r.status !== "deleted",
      run: (r, api) => setReq({
        title: `Suspend ${name(r)}`, description: "They can't sign in, apply or message while suspended.", confirmLabel: "Suspend", withDuration: true, destructive: true,
        onConfirm: (reason, d) => { api.update(r.id, { status: "suspended" } as Partial<T>); logAction("Suspend", "User", name(r), `${reason} · ${d}`); toast.success(`${name(r)} suspended for ${d?.toLowerCase()}`); },
      }),
    },
    {
      label: "Reactivate", icon: RotateCcw, show: (r) => r.status === "suspended" || r.status === "deleted" || r.status === "blocked",
      run: (r, api) => { api.update(r.id, { status: "active" } as Partial<T>); logAction("Reactivate", "User", name(r)); toast.success(`${name(r)} reactivated`); },
    },
    {
      label: "Delete", icon: Trash2, destructive: true, show: (r) => r.status !== "deleted",
      run: (r, api) => setReq({
        title: `Delete ${name(r)}`, description: "The account is closed and hidden from the site.", confirmLabel: "Delete", destructive: true,
        onConfirm: (reason) => { api.update(r.id, { status: "deleted" } as Partial<T>); logAction("Delete", "User", name(r), reason); toast.success(`${name(r)} deleted`); },
      }),
    },
  ];
  return { actions, dialog: <ReasonDialog request={req} onClose={() => setReq(null)} /> };
}

/** Row actions for job posts. */
export function useJobActions<T extends { id: string; title: string; company: string; featured: boolean; status: RowStatus }>() {
  const [req, setReq] = useState<ReasonRequest | null>(null);
  const actions: RowAction<T>[] = [
    { label: "View", icon: Eye, run: () => {} },
    {
      label: "Approve", icon: CheckCircle2, show: (r) => r.status === "pending" || r.status === "flagged",
      run: (r, api) => { api.update(r.id, { status: "active" } as Partial<T>); logAction("Approve", "Job", r.title); toast.success(`“${r.title}” approved`); },
    },
    {
      label: "Reject", icon: XCircle, destructive: true, show: (r) => r.status === "pending",
      run: (r, api) => setReq({
        title: `Reject “${r.title}”`, description: `The reason is sent to ${r.company}.`, confirmLabel: "Reject and notify", destructive: true,
        onConfirm: (reason) => { api.update(r.id, { status: "removed" } as Partial<T>); logAction("Reject", "Job", r.title, `${reason} – sent to employer`); toast.success(`Rejected. ${r.company} was told why.`); },
      }),
    },
    { label: "Edit", icon: Pencil, show: (r) => r.status !== "removed", run: () => toast("Editing opens in a later step") },
    {
      label: (r) => (r.featured ? "Unfeature" : "Feature"), icon: Star, show: (r) => r.status !== "removed",
      run: (r, api) => { api.update(r.id, { featured: !r.featured } as Partial<T>); logAction(r.featured ? "Unfeature" : "Feature", "Job", r.title); toast.success(r.featured ? "Removed from featured" : "Job featured"); },
    },
    {
      label: "Remove", icon: Trash2, destructive: true, show: (r) => r.status !== "removed",
      run: (r, api) => setReq({
        title: `Remove “${r.title}”`, description: `The reason is sent to ${r.company}.`, confirmLabel: "Remove and notify", destructive: true,
        onConfirm: (reason) => { api.update(r.id, { status: "removed", featured: false } as Partial<T>); logAction("Remove", "Job", r.title, `${reason} – sent to employer`); toast.success(`Removed. ${r.company} was told why.`); },
      }),
    },
  ];
  return { actions, dialog: <ReasonDialog request={req} onClose={() => setReq(null)} /> };
}

