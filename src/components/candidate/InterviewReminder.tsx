import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getInterviewJob, interviewLinkLabel, myInterviewSessions } from "@/lib/prescreen";
export function InterviewReminder({ userId }: { userId: string }) {
  const q = useQuery({ queryKey: ["candidate", "interview-sessions", userId], queryFn: () => myInterviewSessions(userId) });
  const pending = q.data?.filter(s => s.status === "invited" || s.status === "in_progress") ?? [];
  return <div className={pending.length ? "space-y-3" : "hidden"}>{pending.map(s => <Reminder key={s.id} userId={userId} session={s} />)}</div>;
}
function Reminder({ userId, session }: { userId: string; session: { id: string; application_id: string; status: string } }) {
  const job = useQuery({ queryKey: ["candidate", "interview-job", userId, session.application_id], queryFn: () => getInterviewJob(session.application_id) });
  if (!job.data) return null;
  return <div className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between"><p className="flex items-start gap-3 text-sm font-semibold text-ink"><Mic className="mt-0.5 size-5 shrink-0 text-primary" />Finish your interview for {job.data.title} – about 10 minutes</p><Button asChild className="shrink-0"><Link to="/candidate/interview/$sessionId" params={{ sessionId: session.id }}>{interviewLinkLabel(session.status)}</Link></Button></div>;
}
