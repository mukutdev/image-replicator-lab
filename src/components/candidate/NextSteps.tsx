import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionCard } from "@/components/app";
import { myInvitesQuery, newInviteCount } from "@/lib/matching";
import { unreadMessagesQuery } from "@/lib/messaging";
import { getInterviewJob, myInterviewSessions } from "@/lib/prescreen";
import type { ReactNode } from "react";

/** Profile step comes from the same checklist as the profile-strength card, so they always agree. */
export type ProfileStep = { left: number; to: string } | null;

const Row = ({ text, action }: { text: ReactNode; action: ReactNode }) => <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3"><p className="min-w-0 break-words text-sm text-ink">{text}</p><div className="shrink-0">{action}</div></li>;

export function NextSteps({ userId, profileStep = null }: { userId: string; profileStep?: ProfileStep }) {
  const invites = useQuery(myInvitesQuery(userId));
  const unread = useQuery(unreadMessagesQuery(userId));
  const sessions = useQuery({ queryKey: ["candidate", "interview-sessions", userId], queryFn: () => myInterviewSessions(userId) });
  const pending = sessions.data?.filter(s => s.status === "invited" || s.status === "in_progress") ?? [];
  const n = invites.data ? newInviteCount(invites.data) : 0;
  if (invites.isPending || unread.isPending || sessions.isPending) return <Skeleton className="h-24 w-full rounded-xl" />;
  const rows: ReactNode[] = [
    ...pending.map(s => <InterviewNext key={s.id} userId={userId} session={s} />),
    ...(unread.data ? [<Row key="msg" text={`You have ${unread.data} unread ${unread.data === 1 ? "message" : "messages"}`} action={<Button asChild variant="outline" className="min-h-11 w-full sm:w-auto"><Link to="/candidate/messages" search={{}}>Reply</Link></Button>} />] : []),
    ...(n > 0 ? [<Row key="inv" text={`${n} new ${n === 1 ? "invite" : "invites"} to apply`} action={<Button asChild variant="outline" className="min-h-11 w-full sm:w-auto"><Link to="/candidate/invites">View invites</Link></Button>} />] : []),
    ...(profileStep && profileStep.left > 0 ? [<Row key="profile" text={`Finish your profile — ${profileStep.left} ${profileStep.left === 1 ? "thing" : "things"} left`} action={<Button asChild variant="outline" className="min-h-11 w-full sm:w-auto"><Link to={profileStep.to}>Finish profile</Link></Button>} />] : []),
  ].slice(0, 3);
  if (!rows.length) return null;
  return <SectionCard title="Next steps"><ul className="divide-y divide-border">{rows}</ul></SectionCard>;
}
function InterviewNext({ userId, session }: { userId: string; session: { id: string; application_id: string; status: string } }) {
  const job = useQuery({ queryKey: ["candidate", "interview-job", userId, session.application_id], queryFn: () => getInterviewJob(session.application_id) });
  if (job.isPending) return <li><Skeleton className="h-12 w-full" /></li>;
  if (!job.data) return null;
  return <Row text={session.status === "in_progress" ? `Finish your screening interview for ${job.data.title}` : `Do your screening interview for ${job.data.title}`} action={<Button asChild className="min-h-11 w-full sm:w-auto"><Link to="/candidate/interview/$sessionId" params={{ sessionId: session.id }}>{session.status === "in_progress" ? "Finish interview" : "Start interview"}</Link></Button>} />;
}
