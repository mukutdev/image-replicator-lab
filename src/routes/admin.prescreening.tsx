import { z } from "zod";
import { PageContainer } from "@/components/app";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/jobsanytime";
import { DataList, fmtDate } from "@/components/admin/AdminKit";
import { ListState, StatTiles, useAdminId } from "@/components/admin/LiveAdmin";
import { Tooltip,TooltipProvider,TooltipTrigger,TooltipContent } from "@/components/ui/tooltip";
import { adminRpc } from "@/lib/admin-rpc";
import { pageHead } from "@/lib/seo";
import { reviewTime, screeningMode } from "@/lib/admin-display";
import { usePricing } from "@/config/plans";
const schema=z.object({totals:z.object({jobs_with_questions:z.number(),jobs_ai:z.number(),invited_30d:z.number(),submitted_30d:z.number(),reviewed_30d:z.number(),failed_30d:z.number(),avg_review_seconds:z.number().nullable()}),recent:z.array(z.object({session_id:z.string(),job_id:z.string(),job_title:z.string(),company:z.string().nullable(),candidate:z.string().nullable(),mode:z.string(),media:z.string().nullable(),status:z.string(),created_at:z.string(),submitted_at:z.string().nullable(),processed_at:z.string().nullable(),error:z.string().nullable()}))});
const label=(s:string)=>({invited:"Invited",in_progress:"In progress",submitted:"Submitted",processed:"Reviewed",reviewed:"Reviewed",failed:"Failed"}[s]??"In progress");
export const Route=createFileRoute("/admin/prescreening")({head:()=>pageHead("Admin · Candidate screening","Candidate screening usage and review processing over the last 30 days."),component:Page});
function Page(){const pricing=usePricing(),id=useAdminId(),q=useQuery({queryKey:["admin","screening",id],queryFn:async()=>schema.parse(await adminRpc("admin_prescreen_overview",{_limit:100}))}),d=q.data;
return <PageContainer size="default" className="space-y-5"><PageHeader title="Candidate screening" description="Activity in the last 30 days." /><p className="rounded-lg border border-border bg-primary/5 p-4 text-sm text-ink">{pricing.posts.standard.name} includes {pricing.posts.standard.interviews} interviews; {pricing.posts.featured.name} includes {pricing.posts.featured.interviews}. Free posts use written questions only.</p><ListState loading={q.isLoading} error={q.error} retry={q.refetch} />{d&&<><StatTiles values={{"Jobs with questions":d.totals.jobs_with_questions,"AI screening jobs":d.totals.jobs_ai,"Invited · 30 days":d.totals.invited_30d,"Submitted · 30 days":d.totals.submitted_30d,"Reviewed · 30 days":d.totals.reviewed_30d,"Failed · 30 days":d.totals.failed_30d,"Average review time":reviewTime(d.totals.avg_review_seconds)}} /><DataList rows={d.recent} rowKey={r=>r.session_id} empty="No candidate screening activity yet." cols={[{label:"Job",render:r=>r.job_title},{label:"Company",render:r=>r.company||"—"},{label:"Job seeker",render:r=>r.candidate||"Name not added"},{label:"Mode",render:r=>screeningMode(r.mode,r.media)},{label:"Status",render:r=><TooltipProvider><Tooltip><TooltipTrigger asChild><span tabIndex={r.error?0:undefined} className={`rounded px-2 py-1 text-xs ${r.status==="failed"?"bg-destructive/10 text-destructive":"bg-muted text-ink"}`}>{label(r.status)}</span></TooltipTrigger>{r.error&&<TooltipContent className="max-w-xs break-words">{r.error}</TooltipContent>}</Tooltip></TooltipProvider>},{label:"Invited",render:r=>fmtDate(r.created_at)},{label:"Submitted",render:r=>fmtDate(r.submitted_at)},{label:"Reviewed",render:r=>fmtDate(r.processed_at)}]} /></>}</PageContainer>;
}
