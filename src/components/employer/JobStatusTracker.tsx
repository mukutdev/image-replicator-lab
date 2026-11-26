import { Check } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { progressForJob, type ProgressJob } from "@/lib/job-progress";
import { HelpTip } from "@/components/jobsanytime/HelpTip";
export function JobStatusTracker({ job, compact, stepsOnly = false, applicants = 0, onEdit }: { job: ProgressJob; compact?: boolean; stepsOnly?: boolean; applicants?: number; onEdit?: () => void }) {
  const { steps, current, exceptional, state } = progressForJob(job);
  return <div className="space-y-2">
    {!stepsOnly ? <HelpTip text="Draft: not submitted. In review: our team is checking the post. Live: job seekers can apply. Paused, closed or expired jobs are not accepting applications." /> : null}
    {exceptional && !stepsOnly ? <span className={cn("inline-flex rounded px-2 py-1 text-xs font-semibold", job.status === "rejected" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")}>{state}</span> :
      <ol className={cn("flex flex-wrap items-center gap-x-2 gap-y-2", compact ? "text-[11px]" : "text-xs")} aria-label="Job progress">
        {steps.map((step, i) => <li key={step} aria-current={i === current ? "step" : undefined} className="flex items-center gap-2">
          {i > 0 ? <span aria-hidden className="text-muted-foreground">→</span> : null}
          <span className={cn("inline-flex items-center gap-1 rounded px-1.5 py-1", i === current ? "bg-primary/10 font-semibold text-primary" : i < current ? "text-emerald" : "text-muted-foreground")}>
            {i < current ? <Check className="size-3" /> : null}{step}
          </span>
        </li>)}
      </ol>}
    {!stepsOnly ? <><p className="text-xs leading-relaxed text-muted-foreground">
      {job.status === "draft" && (!job.paid_at || job.post_type === "trial") ? "Not submitted yet." : job.status === "active" ? `Live on JobsAnytime until ${job.expires_at ? new Date(job.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "the listing expires"}. ${applicants} applicant${applicants === 1 ? "" : "s"}.` : job.status === "rejected" ? job.rejection_reason || "Please update this job before resubmitting." : job.status === "paused" ? "Paused. This job is not visible to job seekers." : job.status === "closed" ? "Closed. This job is no longer taking applications." : job.status === "expired" ? "Expired. This listing is no longer live." : job.paid_at && job.post_type !== "trial" ? "Paid. Our team is reviewing it (usually within a few hours). We'll email you when it's live." : "Our team is reviewing it (usually within a few hours). We'll email you when it's live."}
    </p>
    {job.status === "active" ? (
      <p className="flex flex-wrap items-center gap-3">
        {job.slug ? <Link to="/jobs/$slug" params={{ slug: job.slug }} className="text-xs font-medium text-primary hover:underline">View live job</Link> : null}
        {job.id ? <Link to="/employer/applicants" search={{ job: job.id, view: "suggested" }} className="text-xs font-medium text-primary hover:underline">Suggested candidates</Link> : null}
      </p>
    ) : null}
    {job.status === "rejected" && onEdit ? <Button size="sm" variant="outline" onClick={onEdit}>Edit &amp; resubmit</Button> : null}
    {job.status === "rejected" && job.paid_at && job.post_type !== "trial" ? <p className="text-xs text-muted-foreground">Your payment is kept: no need to pay again.</p> : null}
    </> : null}
  </div>;
}