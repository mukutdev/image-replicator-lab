import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { rpcMessage } from "@/lib/admin-rpc";
import { useSessionInfo } from "@/lib/auth";

export function useAdminAction() {
  const qc = useQueryClient();
  const lock = useRef(false);
  const mutation = useMutation({ mutationFn: (action: () => Promise<unknown>) => action(), onError: e => toast.error(rpcMessage(e)), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin"] }); } });
  const run = async (action: () => Promise<unknown>, message = "Updated.") => {
    if (lock.current) return;
    lock.current = true;
    try { await mutation.mutateAsync(action); toast.success(message); } finally { lock.current = false; }
  };
  return { run, pending: mutation.isPending };
}
export function useAdminId() { return useSessionInfo().data?.userId ?? ""; }
export function ListState({ loading, error, retry }: { loading: boolean; error: unknown; retry: () => unknown }) {
  useEffect(() => { if (error) toast.error(rpcMessage(error)); }, [error]);
  if (loading) return <TableSkeleton />;
  if (error) return <div role="alert" className="space-y-3 rounded-lg border border-border p-4"><p className="break-words text-sm text-destructive">{rpcMessage(error)}</p><Button variant="outline" onClick={() => void retry()}>Retry</Button></div>;
  return null;
}
export const readableKind = (s: string) => ({ application_created: "New applicant", message_created: "New message", job_approved: "Job approved", interview_invited: "Interview invite" }[s] ?? s.replace(/_/g, " ").replace(/^./, c => c.toUpperCase()));
export function StatTiles({ values }: { values: Record<string, number | string> }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Object.entries(values).map(([label, count]) => <div key={label} className="rounded-lg border border-border bg-surface p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold text-ink tabular-nums">{count}</p></div>)}</div>;
}
export const timeAgo = (s: string) => { const days = Math.max(0, Math.floor((Date.now() - new Date(s).getTime()) / 86400000)); return days === 0 ? "today" : `${days} ${days === 1 ? "day" : "days"} ago`; };
