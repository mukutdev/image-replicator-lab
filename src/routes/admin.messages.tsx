import { useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/jobsanytime";
import { DataList, fmtDateTime, fmtDate } from "@/components/admin/AdminKit";
import { ListState, useAdminAction } from "@/components/admin/LiveAdmin";
import { Button } from "@/components/ui/button";
import { flaggedMessagesQuery } from "@/lib/messaging";
import { adminRpc } from "@/lib/admin-rpc";
import { pageHead } from "@/lib/seo";
import { maskLongNumbers } from "@/lib/admin-display";
export const Route = createFileRoute("/admin/messages")({ head: () => pageHead("Admin · Message moderation", "Review messages flagged for possibly sensitive content."), component: Page });
function Page() {
 const {session}=Route.useRouteContext(),[status,setStatus]=useState<"open"|"reviewed"|"all">("open"),action=useAdminAction();
 const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
 const list=useQuery(flaggedMessagesQuery(session.userId,status));
 const all=useQuery(flaggedMessagesQuery(session.userId,"all"));
 const counts={open:all.data?.filter(r=>!r.reviewed_at).length,reviewed:all.data?.filter(r=>!!r.reviewed_at).length,all:all.data?.length};
 return <PageContainer size="default" className="space-y-4"><PageHeader title="Flagged messages" description="Messages that may contain sensitive information, newest first." /><div role="tablist" className="flex gap-2">{(["open","reviewed","all"] as const).map(s=><Button key={s} role="tab" aria-selected={s===status} variant={s===status?"default":"outline"} onClick={()=>setStatus(s)}>{s[0]?.toUpperCase()}{s.slice(1)} {counts[s]===undefined?"…":counts[s]}</Button>)}</div><ListState loading={list.isLoading} error={list.error} retry={list.refetch} />{list.data&&<DataList rows={list.data} rowKey={r=>r.message_id} empty="No flagged messages." cols={[{label:"When",render:r=>fmtDateTime(r.created_at)},{label:"Reason",render:r=><span className="rounded bg-warning/15 px-2 py-1 text-xs text-ink">{r.flag_reason||"Sensitive info"}</span>},{label:"Company",render:r=>r.company_name||"—"},{label:"Job seeker",className:"break-all",render:r=>r.candidate_email||"—"},{label:"Sent by",render:r=>r.sender_side==="employer"?"Employer":"Job seeker"},{label:"Message",render:r=><div><span className="whitespace-pre-line break-words text-xs text-muted-foreground">{revealed.has(r.message_id) ? r.body : maskLongNumbers(r.body)}</span>{maskLongNumbers(r.body) !== r.body && <Button variant="link" size="sm" className="h-auto px-0 py-1 text-xs" onClick={() => setRevealed(current => { const next = new Set(current); if (next.has(r.message_id)) next.delete(r.message_id); else next.add(r.message_id); return next; })}>{revealed.has(r.message_id) ? "Hide" : "Show"}</Button>}</div>},{label:"Review",render:r=>r.reviewed_at?`Reviewed ${fmtDate(r.reviewed_at)}`:"Open"}]} actions={r=>!r.reviewed_at?<Button loading={action.pending} disabled={action.pending} onClick={()=>void action.run(()=>adminRpc("admin_dismiss",{_kind:"flagged_message",_ref_id:r.message_id}),"Flag dismissed — the message stays.").catch(()=>{})}>Dismiss flag (keep message)</Button>:null} />}</PageContainer>;
}
