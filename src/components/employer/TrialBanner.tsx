import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { trialDaysLeft, trialQuery } from "@/lib/recruiter-trial";

export function TrialBanner({ userId }: { userId: string }) {
  const query = useQuery(trialQuery(userId));
  if (query.isError) return <p role="alert" className="text-sm text-destructive">{query.error.message} <Button variant="link" onClick={() => void query.refetch()}>Try again</Button></p>;
  const trial = query.data;
  if (!trial?.started) return null;
  return <aside className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-ink">
    <p>{trial.active ? `Free trial: ${trialDaysLeft(trial.ends_at)} days left · ${trial.active_posts} / ${trial.max_active_posts} active jobs` : "Your free trial has ended"}</p>
    <Button asChild size="sm" variant="outline">{trial.active ? <Link to="/employer/recruiter/paste">Paste more jobs</Link> : <Link to="/employer/billing" hash="plans">See plans</Link>}</Button>
  </aside>;
}