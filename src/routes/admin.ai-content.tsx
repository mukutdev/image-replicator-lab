import { useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataList, fmtDate } from "@/components/admin/AdminKit";
import { ListState, readableKind, useAdminAction } from "@/components/admin/LiveAdmin";
import { aiContentQuery, aiUsageQuery, aiCost, aiFeatureName, type AiContent, type AiContentType } from "@/lib/admin-ai-content";
import { adminRpc } from "@/lib/admin-rpc";
import { JOB_STATUS_LABEL } from "@/lib/employer-jobs";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/ai-content")({
  head: () => pageHead("Admin · AI content", "Review AI-written jobs, outreach, interview summaries and AI usage in JobsAnytime."),
  component: Page,
});
function Page() {
  const { session } = Route.useRouteContext();
  return <AiContentView userId={session.userId} />;
}
const contentLabels: Record<AiContentType, string> = { job_post: "Job post", outreach: "Outreach", interview_summary: "Interview summary" };
const tabs = [
  { value: "all", label: "All", empty: "No AI content yet." },
  { value: "job_post", label: "Job posts", empty: "No AI-written job posts yet." },
  { value: "outreach", label: "Outreach messages", empty: "No outreach messages yet." },
  { value: "interview_summary", label: "Interview summaries", empty: "No AI interview summaries yet." },
  { value: "usage", label: "Usage", empty: "No AI usage recorded for this period." },
] as const;
type Tab = (typeof tabs)[number]["value"];

export function AiContentView({ userId }: { userId: string }) {
  const [tab, setTab] = useState<Tab>("all");
  const [days, setDays] = useState(30);
  const action = useAdminAction();
  const type = tab === "all" || tab === "usage" ? null : tab;
  const feed = useQuery({ ...aiContentQuery(userId, type), enabled: tab !== "usage" });
  const usage = useQuery({ ...aiUsageQuery(userId, days), enabled: tab === "usage" });
  const empty = tabs.find(t => t.value === tab)?.empty ?? "No AI content yet.";
  const retry = (row: AiContent) => void action.run(
    () => adminRpc("admin_retry_review", { _session_id: row.ref_id }),
    "Review restarted. Usually ready in under a minute.",
  ).catch(() => {});
  return <PageContainer size="default" className="min-w-0 space-y-6">
    <PageHeader title="AI content" />
    <Tabs value={tab} onValueChange={v => { const next = tabs.find(t => t.value === v); if (next) setTab(next.value); }}>
      <TabsList data-tour="admin-ai-tabs" className="h-auto w-full flex-wrap justify-start gap-1">
        {tabs.map(t => <TabsTrigger key={t.value} value={t.value} className="whitespace-normal">{t.label}</TabsTrigger>)}
      </TabsList>
      {tabs.filter(t => t.value !== "usage").map(t => <TabsContent key={t.value} value={t.value} className="mt-5 space-y-3">
        <ListState loading={feed.isLoading} error={feed.error} retry={feed.refetch} />
        {!feed.isError && feed.data && (feed.data.length ? <ul className="divide-y divide-border">
          {feed.data.map(row => <ContentRow key={`${row.item_type}:${row.ref_id}`} row={row} retry={() => retry(row)} busy={action.pending} />)}
        </ul> : <p className="py-8 text-center text-sm text-muted-foreground">{empty}</p>)}
      </TabsContent>)}
      <TabsContent value="usage" className="mt-5 space-y-4">
        <Select value={String(days)} onValueChange={v => setDays(Number(v))}>
          <SelectTrigger data-tour="admin-ai-period" aria-label="Usage period" className="w-full sm:w-44"><SelectValue /></SelectTrigger>
          <SelectContent>{[7, 30, 90].map(d => <SelectItem key={d} value={String(d)}>Last {d} days</SelectItem>)}</SelectContent>
        </Select>
        <ListState loading={usage.isLoading} error={usage.error} retry={usage.refetch} />
        {!usage.isError && usage.data && <DataList rows={usage.data} rowKey={r => r.kind} empty={empty} cols={[
          { label: "Feature", render: r => aiFeatureName(r.kind) },
          { label: "Calls", className: "tabular-nums", render: r => r.calls.toLocaleString() },
          { label: "People", className: "tabular-nums", render: r => r.users.toLocaleString() },
          { label: "Last used", render: r => fmtDate(r.last_at) },
          { label: "Cost", className: "tabular-nums", render: r => aiCost(r) },
        ]} />}
      </TabsContent>
    </Tabs>
  </PageContainer>;
}

function ContentRow({ row, retry, busy }: { row: AiContent; retry: () => void; busy: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const status = row.status === "pending_approval" ? "Waiting for approval" : JOB_STATUS_LABEL[row.status as keyof typeof JOB_STATUS_LABEL] ?? readableKind(row.status);
  return <li className="mb-3 min-w-0 rounded-lg border border-border bg-surface p-3 sm:mb-0 sm:rounded-none sm:border-0 sm:bg-transparent sm:px-0 sm:py-4 sm:first:pt-0">
    <article className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-medium text-primary">{contentLabels[row.item_type]}</span>
          <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-ink">{status}</span>
          <time className="text-muted-foreground" dateTime={row.created_at}>{fmtDate(row.created_at)}</time>
        </div>
        <h2 className="break-words font-semibold text-ink">{row.title}</h2>
        <p className="break-words text-sm text-muted-foreground">{row.company_name || "—"}</p>
        {row.excerpt && <>
          <p className={`whitespace-pre-wrap break-words text-sm text-ink ${expanded ? "" : "line-clamp-3"}`}>{row.excerpt}</p>
          <Button variant="link" size="sm" className="h-auto px-0" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>{expanded ? "Show less" : "Show more"}</Button>
        </>}
        {row.problem && <p className="break-words text-sm text-destructive">{row.problem}</p>}
      </div>
      <div className="flex flex-wrap items-start gap-2 sm:max-w-48 sm:justify-end">
        {row.item_type === "job_post" && row.job_id && <Button variant="outline" size="sm" asChild><Link to="/admin/jobs" search={{ job: row.job_id }}>Open in Jobs</Link></Button>}
        {row.item_type === "outreach" && row.job_id && <Button variant="outline" size="sm" asChild><Link to="/admin/jobs" search={{ job: row.job_id }}>View job</Link></Button>}
        {row.item_type === "interview_summary" && <>
          <Button variant="outline" size="sm" asChild><Link to="/admin/prescreening">View screening</Link></Button>
          {row.problem && <Button size="sm" disabled={busy} onClick={retry}>Retry</Button>}
        </>}
      </div>
    </article>
  </li>;
}
