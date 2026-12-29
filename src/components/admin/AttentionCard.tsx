import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, Briefcase, CheckCircle2, Clock, Flag, Mail, MessageSquareWarning, Sparkles, type LucideIcon } from "lucide-react";
import { SectionCard } from "@/components/app";
import { Button } from "@/components/ui/button";
import { attentionQuery } from "@/lib/admin-rpc";
import { ListState, timeAgo, useAdminId } from "./LiveAdmin";

type Item = { key: string; label: string; severity: "high" | "medium" | "low"; count: number; oldest_at: string | null };
const ICON: Record<string, LucideIcon> = { jobs_pending: Briefcase, jobs_expiring: Clock, flagged_messages: MessageSquareWarning, job_reports: Flag };
const iconFor = (k: string) => ICON[k] ?? (k.includes("email") ? Mail : k.includes("ai") || k.includes("review") ? Sparkles : AlertTriangle);

/** Each attention type keeps the action it already had; only the label is more specific. */
function Action({ i }: { i: Item }) {
  if (i.key === "jobs_pending") return <Button asChild size="sm" className="min-h-9"><Link to="/admin/jobs" search={{ status: "pending_approval" }}>Approve queue</Link></Button>;
  if (i.key === "jobs_expiring") return <Button asChild size="sm" variant="outline" className="min-h-9"><Link to="/admin/jobs" search={{ status: "active" }}>Review jobs</Link></Button>;
  if (i.key === "flagged_messages") return <Button asChild size="sm" variant="outline" className="min-h-9"><Link to="/admin/messages">Review messages</Link></Button>;
  if (i.key === "job_reports") return <Button asChild size="sm" variant="outline" className="min-h-9"><Link to="/admin/reports">Review reports</Link></Button>;
  return <Button asChild size="sm" variant="outline" className="min-h-9"><Link to="/admin/health">{i.key.includes("email") ? "Retry email" : i.key.includes("ai") ? "Retry review" : "Review"}</Link></Button>;
}

export function AttentionCard() {
  const query = useQuery(attentionQuery(useAdminId()));
  const items = query.data?.items.filter(i => i.count > 0) ?? [];
  return <SectionCard title="Needs attention" action={query.data && query.data.total > 0 ? <span className="nums rounded-full bg-destructive px-2.5 py-0.5 text-xs font-semibold text-destructive-foreground">{query.data.total}</span> : null}>
    <ListState loading={query.isLoading} error={query.error} retry={query.refetch} />
    {query.data && (query.data.total === 0 ? <p className="flex items-center gap-2 text-sm text-success-fg"><CheckCircle2 className="size-5" />All clear. Nothing needs you right now.</p>
      : <ul className="divide-y divide-border">{items.map(i => { const Icon = iconFor(i.key); return <li key={i.key} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${i.severity === "high" ? "bg-danger-bg text-danger-fg" : i.severity === "medium" ? "bg-warning-bg text-warning-fg" : "bg-muted text-muted-foreground"}`}><Icon className="size-4" aria-hidden /></span>
        <div className="min-w-0 flex-1"><p className="text-sm font-medium text-ink"><span className={`nums mr-1.5 inline-flex rounded-full px-2 text-xs font-semibold ${i.severity === "low" ? "bg-muted text-ink" : "bg-destructive text-destructive-foreground"}`}>{i.count}</span>{i.label}</p>{i.oldest_at && <p className="text-xs text-muted-foreground">Oldest {timeAgo(i.oldest_at)}</p>}</div>
        <Action i={i} />
      </li>; })}</ul>)}
    {/* Aron #52: the red number counts urgent items only; grey items are low priority and not in it. */}
    {query.data && items.some((i) => i.severity === "low") ? <p className="mt-3 text-xs text-muted-foreground">The red number counts urgent items only. Grey items are low priority.</p> : null}
  </SectionCard>;
}

/** Health-type attention items only (everything that isn't jobs or messages). */
export function HealthSummary() {
  const query = useQuery(attentionQuery(useAdminId()));
  const items = query.data?.items.filter(i => !["jobs_pending", "jobs_expiring", "flagged_messages", "job_reports"].includes(i.key)) ?? [];
  return <SectionCard title="System health" action={<Button asChild variant="link" className="h-auto px-0"><Link to="/admin/health">Open Health</Link></Button>}>
    <ListState loading={query.isLoading} error={query.error} retry={query.refetch} />
    {query.data ? items.length ? <ul className="space-y-2">{items.map(i => <li key={i.key} className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate text-ink">{i.label}</span><span className={`nums font-semibold ${i.count ? "text-danger-fg" : "text-muted-foreground"}`}>{i.count}</span></li>)}</ul>
      : <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="size-4 text-success-fg" />No failed emails or AI reviews.</p> : null}
  </SectionCard>;
}
