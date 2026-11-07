import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { seekerChecklist } from "@/lib/get-started";
import { profileProgress } from "@/lib/candidate-workspace";
import type { SeekerDashboard } from "@/lib/db/dashboards";

export function YourProfile({ data }: { data: SeekerDashboard }) {
  const progress = profileProgress(seekerChecklist(data));
  if (progress.percent === 100) return null;
  return <section className="flex flex-col gap-5 border-y border-border py-5 sm:flex-row"><div className="flex shrink-0 items-center gap-4 sm:block"><div role="progressbar" aria-label="Your profile" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} className="relative size-20"><svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden><circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="7" className="text-muted" /><circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="7" pathLength="100" strokeDasharray={`${progress.percent} 100`} className="text-primary" /></svg><span className="nums absolute inset-0 flex items-center justify-center font-semibold text-ink">{progress.percent}%</span></div><h2 className="font-semibold text-ink sm:mt-2">Your profile</h2></div><ul className="min-w-0 flex-1 divide-y divide-border">{progress.open.map(i => <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="text-sm text-ink">{i.label}</span><Button asChild variant="outline" className="min-h-11"><Link to={i.id === "name" || i.id === "resume" ? "/candidate/profile" : i.to} hash={i.id === "resume" ? "resume" : i.id === "name" ? "personal" : undefined}>{i.label}</Link></Button></li>)}</ul></section>;
}