import { useState } from "react";
import { PageContainer } from "@/components/app";
import { z } from "zod";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/jobsanytime";
import { Input } from "@/components/ui/input";
import { DataList, fmtDate } from "@/components/admin/AdminKit";
import { ListState, StatTiles, useAdminId } from "@/components/admin/LiveAdmin";
import { adminRpc } from "@/lib/admin-rpc";
import { pageHead } from "@/lib/seo";
import { categoryLabel, useCategories } from "@/config/categories";
const schema=z.object({totals:z.object({active:z.number(),pending:z.number(),unsubscribed:z.number(),instant:z.number(),daily:z.number(),sent_7d:z.number(),sent_30d:z.number()}),top_categories:z.array(z.object({name:z.string(),alerts:z.number()})),recent:z.array(z.object({email:z.string(),category:z.string().nullable(),subcategory:z.string().nullable(),market_slug:z.string().nullable(),frequency:z.string(),status:z.string(),created_at:z.string(),last_sent_at:z.string().nullable(),sent_total:z.number()}))});
export const Route = createFileRoute("/admin/alerts")({head:()=>pageHead("Admin · Job alerts","Email job alert activity, subscriptions and popular categories."),component:Page});
function Page(){
 useCategories(); const id=useAdminId(),[search,setSearch]=useState(""),q=useQuery({queryKey:["admin","alerts",id],queryFn:async()=>schema.parse(await adminRpc("admin_alerts_overview",{_limit:100}))}),d=q.data;
 const max=Math.max(1,...(d?.top_categories.map(r=>r.alerts)??[]));
 return <PageContainer size="default" className="space-y-6"><PageHeader title="Job alerts" /><ListState loading={q.isLoading} error={q.error} retry={q.refetch} />{d&&<><div data-tour="admin-alert-totals"><StatTiles values={{Active:d.totals.active,"Waiting for email confirm":d.totals.pending,Unsubscribed:d.totals.unsubscribed,Instant:d.totals.instant,Daily:d.totals.daily,"Sent · 7 days":d.totals.sent_7d,"Sent · 30 days":d.totals.sent_30d}} /></div><section data-tour="admin-alert-top"><h2 className="mb-3 font-semibold">Top categories</h2><ul className="space-y-3">{d.top_categories.map(r=><li key={r.name}><div className="mb-1 flex justify-between gap-2 text-sm"><span>{r.name}</span><span>{r.alerts}</span></div><progress aria-label={r.name} value={r.alerts} max={max} className="h-2 w-full accent-primary" /></li>)}</ul>{!d.top_categories.length&&<p className="text-sm text-muted-foreground">No category subscriptions yet.</p>}</section><Input aria-label="Search job alerts" placeholder="Search email, category or community" value={search} onChange={e=>setSearch(e.target.value)} /><DataList rows={d.recent.filter(r=>[r.email,r.category,r.subcategory,r.market_slug].join(" ").toLowerCase().includes(search.toLowerCase()))} rowKey={r=>`${r.email}-${r.created_at}-${r.category}`} empty="No job alerts match." cols={[{label:"Email",className:"break-all",render:r=>r.email},{label:"Category",render:r=>r.category?categoryLabel(r.category,r.subcategory??undefined):"All"},{label:"Community",render:r=>r.market_slug||"All"},{label:"Frequency",render:r=>r.frequency},{label:"Status",render:r=><span className={`rounded px-2 py-1 text-xs ${r.status==="active"?"bg-match-strong text-match-strong-foreground":"bg-muted text-muted-foreground"}`}>{r.status==="active"?"Active":r.status==="unsubscribed"?"Unsubscribed":"Waiting for email confirm"}</span>},{label:"Created",render:r=>fmtDate(r.created_at)},{label:"Last sent",render:r=>fmtDate(r.last_sent_at)},{label:"Sent",render:r=>r.sent_total ?? 0}]} /></>}</PageContainer>;
}
