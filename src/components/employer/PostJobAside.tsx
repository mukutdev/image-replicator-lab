import { Link } from "@tanstack/react-router";
import { CheckCircle2, Clock, Lightbulb, LifeBuoy, MapPin } from "lucide-react";
import { SectionCard } from "@/components/app";

/** Right-hand helper column for Post a job: live summary, writing tips and what happens after publishing. */
export function PostJobAside({ step, steps, title, location }: { step: number; steps: string[]; title: string; location: string }) {
  return (
    <>
      <SectionCard title="Your job post">
        <p className="text-sm text-muted-foreground">Step {Math.min(step + 1, steps.length)} of {steps.length} · {steps[step] ?? ""}</p>
        {title.trim() ? <p className="mt-2 font-semibold text-ink">{title}</p> : <p className="mt-2 text-sm text-muted-foreground">Your title shows here once it's written.</p>}
        {location.trim() ? <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="size-4" aria-hidden />{location}</p> : null}
        <p className="mt-3 text-xs text-muted-foreground">Your work saves on this device as you go.</p>
      </SectionCard>
      <SectionCard title="Tips for a great post">
        <ul className="space-y-2 text-sm text-foreground">
          {["Use a clear, common job title", "Say the days and hours, for example Sunday shifts or an early Friday finish", "Give a pay range. Posts with pay get more applicants", "Keep requirements to what really matters"].map((t) => (
            <li key={t} className="flex gap-2"><Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{t}</li>
          ))}
        </ul>
      </SectionCard>
      <SectionCard title="What happens next">
        <ol className="space-y-2 text-sm text-foreground">
          <li className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />We review your post before it goes live</li>
          <li className="flex gap-2"><Clock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />Once approved it's live for 30 days</li>
          <li className="flex gap-2"><LifeBuoy className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />Questions? <Link to="/help" className="text-primary underline">Visit Help</Link></li>
        </ol>
      </SectionCard>
    </>
  );
}
