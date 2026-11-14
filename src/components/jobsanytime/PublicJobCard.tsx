import { Link } from "@tanstack/react-router";
import { MoreHorizontal, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PublicJob } from "@/lib/db/jobs";
import { currentOrigin, sharePayload } from "@/lib/share";
import { ARRANGEMENT_LABEL, EMPLOYMENT_LABEL, formatSalary, postedAgo } from "@/lib/public-jobs";
import { experienceLevelLabel } from "@/lib/employer-jobs";
import { SampleTag } from "./SampleTag";
import { ShareMenu } from "./ShareMenu";
import { SaveJobButton } from "./SaveJobButton";
import { ReferralBonusBadge } from "./ReferralBonus";

export function DbCompanyLogo({ name, url, size = "xs", className }: { name: string; url: string | null | undefined; size?: "xs" | "md" | "lg" | "xl"; className?: string }) {
  const s = { xs: "size-10 text-xs", md: "size-12 text-sm", lg: "size-16 text-lg", xl: "size-20 text-xl" }[size];
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-primary font-bold text-primary-foreground", s, className)}>
      {url ? <img src={url} alt="" loading="lazy" decoding="async" width={80} height={80} className="size-full bg-surface object-cover" /> : name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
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
 * "Featured" tab that sits above the card's top edge, like a bookmark flag.
 * The card reserves room for it: mt-3 above, pt-4 so the tab's lower half
 * stays inside the card's own padding and never touches the title.
 */
export function FeaturedFlag({ className }: { className?: string | undefined }) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute -top-2.5 left-4 z-20 inline-flex items-center gap-1 rounded-t-[9px] border border-b-0 border-featured/40 bg-featured-bg px-2 py-1 text-[11px] leading-none font-semibold tracking-wide text-featured-fg",
        className,
      )}
    >
      <Star className="size-3 fill-featured text-featured" aria-hidden />Featured
    </span>
  );
}

/** Card classes a featured job needs so the flag above it has room. */
export const FEATURED_CARD_CLASS = "mt-3 pt-4";

/** Compact three-line card for a job from the database. */
export function PublicJobCard({ job, className, note }: { job: PublicJob; className?: string | undefined; note?: string | undefined; index?: number }) {
  const salary = formatSalary(job);
  const level = experienceLevelLabel(job.experience_level);
  const share = sharePayload(job, job.company?.name ?? "JobsAnytime", currentOrigin());
  const featured = job.post_type === "featured";
  return (
    <article className={cn("job-card-lift group relative flex min-w-0 gap-3 rounded-xl border border-border bg-surface p-3.5 hover:border-primary/30", featured && FEATURED_CARD_CLASS, className)}>
      {featured ? <FeaturedFlag /> : null}
      <DbCompanyLogo name={job.company?.name ?? "?"} url={job.company?.logo_url} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 flex-1 truncate pt-0.5 text-[15px] font-semibold text-ink">
            <Link preload={false} to="/jobs/$slug" params={{ slug: job.slug }} className="after:absolute after:inset-0 group-hover:text-primary">{job.title}</Link>
          </h3>
          <div className="-mt-1.5 -mr-1.5 flex shrink-0 items-center">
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
        {job.is_demo || level ? (
          <div className="mb-1 mt-0.5 flex flex-wrap items-center gap-1.5">
            {job.is_demo ? <SampleTag /> : null}
            {level ? <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-ink">{level}</span> : null}
          </div>
        ) : null}
        <p className="truncate text-sm text-muted-foreground">
          {job.company ? <Link preload={false} to="/companies/$slug" params={{ slug: job.company.slug }} className="relative z-10 hover:text-primary">{job.company.name}</Link> : null}
          {" · "}{job.city}, {job.state}
        </p>
        <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <p className="min-w-0 sm:truncate">
            {EMPLOYMENT_LABEL[job.employment_type]} · {ARRANGEMENT_LABEL[job.work_arrangement]}
            {salary ? <> · <span className="nums font-semibold text-ink">{salary}</span></> : null}
          </p>
          <span className="shrink-0">{note ? <span className="font-medium text-primary">{note}</span> : postedAgo(job.published_at)}</span>
        </div>
      {!job.is_demo && job.referral_bonus ? <div className="mt-1"><ReferralBonusBadge bonus={job.referral_bonus} /></div> : null}
      </div>
    </article>
  );
}
