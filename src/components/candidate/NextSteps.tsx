import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { myInvitesQuery, newInviteCount } from "@/lib/matching";
import { unreadMessagesQuery } from "@/lib/messaging";
import { getInterviewJob, myInterviewSessions } from "@/lib/prescreen";

export function NextSteps({ userId }: { userId: string }) {
  const invites = useQuery(myInvitesQuery(userId));
  const unread = useQuery(unreadMessagesQuery(userId));
  const sessions = useQuery({ queryKey: ["candidate", "interview-sessions", userId], queryFn: () => myInterviewSessions(userId) });
  const pending = sessions.data?.filter(s => s.status === "invited" || s.status === "in_progress") ?? [];
  const n = invites.data ? newInviteCount(invites.data) : 0;
  if (invites.isPending || unread.isPending || sessions.isPending) return <Skeleton className="h-24 w-full" />;
  if (!pending.length && !n && !unread.data) return null;
  return <section className="space-y-3 border-y border-border py-5"><h2 className="text-xl font-semibold text-ink">Next steps</h2>
    {pending.map(s => <InterviewNext key={s.id} userId={userId} session={s} />)}
    {n > 0 ? <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-ink">{n} new invites</p><Button asChild variant="outline" className="min-h-11"><Link to="/candidate/invites">View invites</Link></Button></div> : null}
    {unread.data ? <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-ink">{unread.data} unread messages</p><Button asChild variant="outline" className="min-h-11"><Link to="/candidate/messages" search={{ t: undefined }}>Read messages</Link></Button></div> : null}
  </section>;
}
function InterviewNext({ userId, session }: { userId: string; session: { id: string; application_id: string; status: string } }) {
  const job = useQuery({ queryKey: ["candidate", "interview-job", userId, session.application_id], queryFn: () => getInterviewJob(session.application_id) });
  if (job.isPending) return <Skeleton className="h-12 w-full" />;
  if (!job.data) return null;
  return <div className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 break-words text-sm text-ink">{session.status === "in_progress" ? `Finish your interview for ${job.data.title}` : `${job.data.company?.name ?? "The employer"} wants to interview you`}</p><Button asChild className="min-h-11"><Link to="/candidate/interview/$sessionId" params={{ sessionId: session.id }}>{session.status === "in_progress" ? "Finish interview" : "Start interview"}</Link></Button></div>;
}