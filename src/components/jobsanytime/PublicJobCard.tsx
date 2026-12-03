import { Link } from "@tanstack/react-router";
import { MoreHorizontal, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PublicJob } from "@/lib/db/jobs";
import { currentOrigin, sharePayload } from "@/lib/share";
import { ARRANGEMENT_LABEL, EMPLOYMENT_LABEL, formatSalary, jobLocationName, postedAgo } from "@/lib/public-jobs";
import { experienceLevelLabel } from "@/lib/employer-jobs";
import { SampleTag } from "./SampleTag";
import { ShareMenu } from "./ShareMenu";
import { SaveJobButton } from "./SaveJobButton";
import { ReferralBonusBadge } from "./ReferralBonus";
import { jobEmployer } from "@/lib/job-employer";

export function DbCompanyLogo({ name, url, size = "xs", className }: { name: string; url: string | null | undefined; size?: "xs" | "md" | "lg" | "xl"; className?: string }) {
  const s = { xs: "size-10 text-xs", md: "size-12 text-sm", lg: "size-16 text-lg", xl: "size-20 text-xl" }[size];
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-primary font-bold text-primary-foreground", s, className)}>
      {url ? <img src={url} alt="" loading="lazy" decoding="async" width={80} height={80} className="size-full bg-surface object-contain p-1" /> : name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
    </span>
  );
}

/** "Featured" badge for paid featured jobs (job page, lists). */
export function FeaturedBadge({ className }: { className?: string | undefined }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full bg-featured/15 px-2 py-0.5 text-[11px] font-semibold text-ink", className)}>
      <Star className="size-3 fill-featured text-featured" aria-hidden />Featured
    </span>
  );
}

/**
 * "Featured" pill shown inside the card, above the title, with clear space
 * from the card border (it never sits on or touches the border).
 */
export function FeaturedFlag({ className }: { className?: string | undefined }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border border-featured/50 bg-featured-bg px-2 py-0.5 text-[11px] leading-4 font-semibold tracking-wide text-featured-fg",
        className,
      )}
    >
      <Star className="size-3 fill-featured text-featured" aria-hidden />Featured
    </span>
  );
}

/** Featured cards no longer need extra room: the pill sits inside the card. Kept for existing callers. */
export const FEATURED_CARD_CLASS = "";

/** Compact card for a job from the database: title may wrap to two lines; Save and Share sit in the footer. */
export function PublicJobCard({ job, className, note }: { job: PublicJob; className?: string | undefined; note?: string | undefined; index?: number }) {
  const salary = formatSalary(job);
  const level = experienceLevelLabel(job.experience_level);
  const employer = jobEmployer(job);
  const share = sharePayload(job, employer.name ?? "JobsAnytime", currentOrigin());
  const featured = job.post_type === "featured";
  return (
    <article className={cn("job-card-lift group relative flex min-w-0 gap-3 rounded-xl border border-border bg-surface p-3.5 hover:border-primary/30", className)}>
      <DbCompanyLogo name={employer.name ?? "?"} url={employer.logoUrl} />
      <div className="flex min-w-0 flex-1 flex-col">
        {featured || job.is_demo || level ? (
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            {featured ? <FeaturedFlag /> : null}
            {job.is_demo ? <SampleTag /> : null}
            {level ? <span className="shrink-0 rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-ink">{level}</span> : null}
          </div>
        ) : null}
        <h3 className="line-clamp-2 break-words text-[15px] font-semibold leading-snug text-ink">
          <Link preload={false} to="/jobs/$slug" params={{ slug: job.slug }} className="after:absolute after:inset-0 group-hover:text-primary">{job.title}</Link>
        </h3>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          {employer.slug ? <Link preload={false} to="/companies/$slug" params={{ slug: employer.slug }} className="relative z-10 hover:text-primary">{employer.name}</Link> : employer.name}
          {employer.name ? " · " : null}{jobLocationName(job)}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {EMPLOYMENT_LABEL[job.employment_type]} · {ARRANGEMENT_LABEL[job.work_arrangement]}
          {salary ? <> · <span className="nums font-semibold text-ink">{salary}</span></> : null}
        </p>
        {!job.is_demo && job.referral_bonus ? <div className="mt-1"><ReferralBonusBadge bonus={job.referral_bonus} /></div> : null}
        <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
          <span className="min-w-0 truncate text-xs text-muted-foreground">{note ? <span className="font-medium text-primary">{note}</span> : postedAgo(job.published_at)}</span>
          <div className="-mb-1.5 -mr-1.5 flex shrink-0 items-center">
            {!job.is_demo ? <SaveJobButton jobId={job.id} title={job.title} /> : null}
            <ShareMenu share={share}>
              <button
                type="button"
                aria-label={`Share ${job.title}`}
                className="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-ink"
              >
                <MoreHorizontal className="size-4" aria-hidden />
              </button>
            </ShareMenu>
          </div>
        </div>
      </div>
    </article>
  );
}
