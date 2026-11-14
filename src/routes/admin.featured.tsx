import { useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/jobsanytime";
import { Switch } from "@/components/ui/switch";
import { DataList, fmtDate } from "@/components/admin/AdminKit";
import { ListState, useAdminId, readableKind } from "@/components/admin/LiveAdmin";
import { adminRpc } from "@/lib/admin-rpc";
import { pageHead } from "@/lib/seo";
import { countLabel } from "@/lib/admin-display";
export const Route = createFileRoute("/admin/featured")({ head: () => pageHead("Admin · Featured jobs", "Live featured posts, expiry dates and applicant activity."), component: Page });
function Page() {
 const id = useAdminId(), [ended,setEnded]=useState(false), query=useQuery({queryKey:["admin","featured",id,ended],queryFn:()=>adminRpc("admin_featured_jobs",{_include_ended:ended})});
 return <PageContainer size="default" className="space-y-5"><PageHeader title="Featured jobs" /><label className="flex items-center gap-2 text-sm"><Switch checked={ended} onCheckedChange={setEnded} />Show ended</label><ListState loading={query.isLoading} error={query.error} retry={query.refetch} />{query.data && <DataList rows={query.data} rowKey={r=>r.job_id} empty="No featured jobs to show." cols={[{label:"Job",render:r=><Link to="/jobs/$slug" params={{slug:r.slug}} className="font-medium text-primary">{r.title}</Link>},{label:"Company",render:r=>r.company},{label:"Status",render:r=><span className="rounded bg-muted px-2 py-1 text-xs">{readableKind(r.status)}</span>},{label:"Live since",render:r=>fmtDate(r.published_at)},{label:"Ends",render:r=><span>{fmtDate(r.expires_at)}<span className="block text-xs text-muted-foreground">{countLabel(Math.max(0,Math.ceil((new Date(r.expires_at).getTime()-Date.now())/86400000)), "day")} left</span></span>},{label:"Applicants",render:r=><span>{r.applications}<span className="block text-xs text-muted-foreground">+{r.applications_7d} in 7 days</span></span>}]} />}</PageContainer>;
}
