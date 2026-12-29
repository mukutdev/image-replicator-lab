import { CrumbSep } from "@/components/app/CrumbSep";
import { track } from "@/lib/site-analytics";
import { useRoleShown } from "@/components/home/useWhoChoice";
import { RichDescription } from "@/components/jobsanytime/RichDescription";
import { snippet } from "@/lib/rich-text";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { saveReferral, shouldCountReferralClick, validReferralCode } from "@/lib/referral-storage";
import { ReferralBonusBadge } from "@/components/jobsanytime/ReferralBonus";
import { ReferSomeone } from "@/components/jobsanytime/ReferSomeone";
import { categoryLabel, categoryName, subBySlug } from "@/config/categories";
import { createFileRoute, Link, notFound, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Briefcase, Check, Clock, Lock, MapPin, Share2 } from "lucide-react";
import { ApplyDialog } from "@/components/jobsanytime/ApplyDialog";
import { QuickApplyDialog } from "@/components/jobsanytime/QuickApplyDialog";
import { ReportJobButton } from "@/components/jobsanytime/ReportJobDialog";
import { entryForJob, readEntries } from "@/lib/quick-apply";
import { SaveJobButton } from "@/components/jobsanytime/SaveJobButton";
import { JobAlertBox } from "@/components/jobsanytime/JobAlertBox";
import { RememberBrowse } from "@/components/jobsanytime/BrowseAlertBar";
import { DbCompanyLogo, FeaturedBadge, PublicJobCard } from "@/components/jobsanytime/PublicJobCard";
import { SampleTag } from "@/components/jobsanytime/SampleTag";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getJobBySlug, type PublicJobDetail } from "@/lib/db/jobs";
import { getAppliedJob } from "@/lib/applied-job";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { jobRowsFromCache, cachedRelatedJobs } from "@/lib/related-jobs";
import { hasApplied } from "@/lib/db/applications";
import { rememberReturnTo, useSessionInfo } from "@/lib/auth";
import { jobAreaLink } from "@/lib/area-groups";
import { ARRANGEMENT_LABEL, EMPLOYMENT_LABEL, formatSalary, jobLocationName, postedAgo, SAMPLE_CLOSED } from "@/lib/public-jobs";
import { experienceLevelLabel } from "@/lib/employer-jobs";
import { myApplyProfileKey } from "@/components/jobsanytime/ApplyDialog";
import { getMyCandidateProfile } from "@/lib/db/profiles";
import { ShareMenu } from "@/components/jobsanytime/ShareMenu";
import { currentOrigin, sharePayload } from "@/lib/share";
import { buildJobPostingJsonLd, safeJsonLd } from "@/lib/job-jsonld";
import { canonicalUrl } from "@/config/site";
import { jobEmployer } from "@/lib/job-employer";

import { publicJobQuery as jobQuery, publicJobsQuery as jobsSearchQuery } from "@/lib/public-queries";
import { publicPrescreenQuery, publicPrescreenText } from "@/lib/prescreen";
import { seekerMatchesQuery } from "@/lib/matching";
import { matchReasons } from "@/lib/candidate-workspace";
import { seekerJobStatusLabel } from "@/lib/job-status";
import { MatchBadge } from "@/components/jobsanytime/MatchBadge";

export const Route = createFileRoute("/jobs/$slug")({
  validateSearch: (s: Record<string, unknown>): { ref?: string } => validReferralCode(s["ref"]) ? { ref: s["ref"] } : {},
  loader: async ({ params, context }) => {
    const job = await context.queryClient.ensureQueryData({ ...jobQuery(params.slug), revalidateIfStale: true });
    if (!job) throw notFound();
    return {
      title: job.title, slug: job.slug, company: jobEmployer(job).name, city: job.city, state: job.state,
      share: `${jobLocationName(job)} · ${formatSalary(job) ?? EMPLOYMENT_LABEL[job.employment_type]}`,
      description: snippet(job.description, 155),
      jsonLd: buildJobPostingJsonLd(job),
    };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Job unavailable — JobsAnytime" }, { name: "robots", content: "noindex" }] };
    const title = `${loaderData.title} – ${loaderData.company ?? "JobsAnytime employer"} – ${loaderData.city}, ${loaderData.state} | JobsAnytime`;
    const shareTitle = loaderData.company ? `${loaderData.title} · ${loaderData.company}` : loaderData.title;
    const url = canonicalUrl(`/jobs/${loaderData.slug}`);
    return {
      meta: [
        { title },
        { name: "description", content: loaderData.description },
        { property: "og:title", content: shareTitle },
        { property: "og:description", content: loaderData.share },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: shareTitle },
        { name: "twitter:description", content: loaderData.share },
      ],
      links: [{ rel: "canonical", href: url }],
      // Google Jobs structured data; omitted for sample or non-live jobs.
      scripts: loaderData.jsonLd ? [{ type: "application/ld+json", children: safeJsonLd(loaderData.jsonLd) }] : [],
    };
  },
  notFoundComponent: JobNotFound,
  errorComponent: JobNotFound,
  component: JobDetailRoute,
});

function JobDetailRoute() {
  useRoleShown();
  const { slug } = Route.useParams();
  return <JobDetail key={slug} />;
}

function JobNotFound() {
  const { slug } = Route.useParams();
  const { data: session } = useSessionInfo();
  const appliedJob = useQuery({ queryKey: ["candidate", "applied-job", session?.userId, slug], queryFn: () => getAppliedJob(slug), enabled: !!session?.roles.includes("candidate") });
  // E82 (Aron, Dec 17): admins (and the job's own employer) can preview a job that is not live yet, e.g. from the
  // approval screen. RLS decides what this browser read returns; it never uses the public cache.
  const canPreview = !!session && (session.roles.includes("admin") || session.roles.includes("employer"));
  const previewJob = useQuery({ queryKey: ["staff", "job-preview", session?.userId, slug], queryFn: async () => { const j = await getJobBySlug(slug); return j && !j.is_demo ? j : null; }, enabled: canPreview });
  if (appliedJob.isLoading || (canPreview && previewJob.isLoading)) return <TableSkeleton rows={4} />;
  if (appliedJob.data) return <JobDetail jobOverride={appliedJob.data} />;
  if (previewJob.data) return <JobDetail jobOverride={previewJob.data} preview />;
  return <JobGone slug={slug} />;
}

/** Aron #23/#28: a closed, expired or mistyped job link is never a dead end. It shows open jobs like the one asked
 *  for (words from the link), a search for those words, and a job-alert signup. */
const STOP = new Set(["and", "the", "for", "with", "job", "jobs", "full", "time", "part", "remote", "hybrid", "ny", "nj", "brooklyn", "lakewood", "monsey"]);
function slugWords(slug: string) {
  return slug.toLowerCase().split("-").filter((w) => /^[a-z]{3,}$/.test(w) && !STOP.has(w)).slice(0, 4);
}
function JobGone({ slug }: { slug: string }) {
  const words = slugWords(slug);
  const q = words.join(" or ");
  const like = useQuery({ ...jobsSearchQuery({ q, pageSize: 3 }), enabled: words.length > 0 });
  const newest = useQuery({ ...jobsSearchQuery({ pageSize: 3 }), enabled: !words.length || (like.isSuccess && !like.data.rows.length) });
  const rows = like.data?.rows.length ? like.data.rows : newest.data?.rows ?? [];
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-ink">This job is no longer available</h1>
        <p className="mt-2 text-muted-foreground">It may have been filled, closed by the employer, or the link was cut off.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {words.length ? <Button asChild className="bg-primary text-primary-foreground hover:bg-primary-hover"><Link to="/jobs" search={{ q: words.slice(0, 2).join(" ") } as never}>Search “{words.slice(0, 2).join(" ")}”</Link></Button> : null}
          <Button asChild variant={words.length ? "outline" : "default"}><Link to="/jobs">Browse all open jobs</Link></Button>
        </div>
      </div>
      {rows.length ? (
        <section className="mt-10">
          <h2 className="text-lg font-semibold text-ink">{like.data?.rows.length ? "Similar open jobs" : "Newest jobs"}</h2>
          <div className="mt-4 grid gap-3">{rows.map((j) => <PublicJobCard key={j.id} job={j} />)}</div>
        </section>
      ) : null}
      <div className="mt-10"><JobAlertBox target={{}} chooseTarget heading="Get new jobs by email" subtext="Pick a category and area. Free, unsubscribe anytime." /></div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border pt-8 first:border-0 first:pt-0">
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function JobDetail({ jobOverride, preview = false }: { jobOverride?: PublicJobDetail; preview?: boolean } = {}) {
  const { slug } = Route.useParams();
  const { ref } = Route.useSearch();
  const { data: publicJob } = useSuspenseQuery(jobQuery(slug));
  const job = jobOverride ?? publicJob;
  useEffect(() => { if (job && !job.is_demo && !preview) track("job_viewed", { job_id: job.id, title: job.title, slug: job.slug, category: job.category_slug ?? undefined, tier: job.post_type ?? undefined }); }, [job?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!job || !ref) return;
    saveReferral(job.id, ref);
    // C35: count the click for the referrer's "My referrals" page.
    if (shouldCountReferralClick(ref)) void import("@/integrations/supabase/client").then(({ supabase }) => (supabase.rpc as unknown as (n: string, a: Record<string, unknown>) => Promise<unknown>)("record_referral_click", { _code: ref })).catch(() => undefined);
  }, [job?.id, ref]);
  const { data: session } = useSessionInfo();
  const areaLink = job ? jobAreaLink(job, jobLocationName(job)) : null;
  const navigate = useNavigate();
  const { href } = useLocation();
  const [applyOpen, setApplyOpen] = useState(false);
  const applied = useQuery({ queryKey: ["candidate", "applied", session?.userId, job?.id], queryFn: () => job ? hasApplied(job.id) : false, enabled: !!job && !!session });
  const [justApplied, setJustApplied] = useState(false);
  const [savedQuick, setSavedQuick] = useState(false);
  const [quickMode, setQuickMode] = useState(false); // stays on after the code signs them in, so the result screen shows
  useEffect(() => { if (job && !session) setSavedQuick(!!entryForJob(readEntries(), job.id)); }, [job?.id, session, applyOpen]);
  // Similar jobs (Aron C14): read real live jobs of the same field (Featured first, newest), card columns only.
  // Earlier this used only list caches from the last minute, so a job opened from a link showed none.
  const similar = useQuery({
    queryKey: ["public-jobs", "similar", job?.category_slug, job?.id],
    queryFn: async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { unwrap } = await import("@/lib/db/errors");
      const { JOB_CARD_COLS, liveSince } = await import("@/lib/db/jobs");
      return (unwrap(await supabase.from("jobs").select(JOB_CARD_COLS).eq("status", "active").eq("is_demo", false).gt("expires_at", liveSince())
        .eq("category_slug", job?.category_slug ?? "").neq("id", job?.id ?? "").order("published_at", { ascending: false, nullsFirst: false }).limit(12)) ?? []) as unknown[];
    },
    enabled: !!job,
    staleTime: 5 * 60_000,
  });
  const lists = [jobRowsFromCache(similar.data ?? [])];
  const featuredFirst = (rows: ReturnType<typeof jobRowsFromCache>) => [...rows].sort((a, b) => Number(b.post_type === "featured") - Number(a.post_type === "featured"));
  const similarRows = cachedRelatedJobs(lists.map(featuredFirst), new Set(lists.flat().map(row => row.id)), job?.id ?? "");
  const isCandidate = !!session?.roles.includes("candidate");
  const myProfile = useQuery({ queryKey: [...myApplyProfileKey, session?.userId], queryFn: getMyCandidateProfile, enabled: !!session && isCandidate && !!job?.require_resume });
  const prescreen = useQuery({ ...publicPrescreenQuery(job?.id ?? ""), enabled: !!job && !job.is_demo });
  const interviewText = prescreen.data ? publicPrescreenText(prescreen.data) : null;
  const matches = useQuery({ ...seekerMatchesQuery(session?.userId ?? ""), enabled: isCandidate && !!job });
  if (!job) return <JobNotFound />;
  const employer = jobEmployer(job);
  const salary = formatSalary(job);
  const match = matches.data?.find(m => m.id === job.id);
  const matchReasonList = matchReasons(match?.reasons ?? []);
  const level = experienceLevelLabel(job.experience_level);
  const isApplied = justApplied || !!applied.data;
  // The server also blocks applying without a resume; this explains it up front.
  const jobClosed = job.status !== "active";
  const closedLabel = preview && job.status !== "active" && !seekerJobStatusLabel(job.status) ? "Not live yet" : seekerJobStatusLabel(job.status) ?? "Job closed";
  const needsResume = !jobClosed && !!job.require_resume && isCandidate && !!myProfile.data && !myProfile.data.resume_path;

  const share = sharePayload(job, employer.name ?? "JobsAnytime", currentOrigin());
  const onApply = () => {
    if (jobClosed) return;
    if (job) track("apply_started", { job_id: job.id, title: job.title, slug: job.slug, mode: session ? "signed_in" : "quick" });
    // Signed-out visitors apply here; a referral link keeps the sign-in flow so the referral is kept.
    if (!session && !ref) { setQuickMode(true); setApplyOpen(true); return; }
    if (!session) {
      rememberReturnTo(href);
      void navigate({ to: "/login", search: { redirect: href } });
      return;
    }
    setApplyOpen(true);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-28 sm:px-6 sm:pt-10 lg:pb-10">
      {preview && job.status !== "active" ? (
        <p role="status" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          Preview: this job is not live yet ({job.status === "pending_approval" ? "waiting for approval" : job.status.replace(/_/g, " ")}). Only you can see this page.
        </p>
      ) : null}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        <Link to="/jobs" className="hover:text-primary">Jobs</Link>
        <CrumbSep />
        <Link to="/jobs/category/$slug" params={{ slug: job.category_slug }} className="hover:text-primary">{categoryName(job.category_slug)}</Link>
        <CrumbSep />
        {job.subcategory_slug && subBySlug(job.category_slug, job.subcategory_slug) && subBySlug(job.category_slug, job.subcategory_slug)?.name !== categoryName(job.category_slug) ? <>
          <Link to="/jobs/category/$slug/$sub" params={{ slug: job.category_slug, sub: job.subcategory_slug }} className="hover:text-primary">{subBySlug(job.category_slug, job.subcategory_slug)?.name}</Link>
          <CrumbSep />
        </> : null}
        <span className="truncate font-medium text-ink">{job.title}</span>
      </nav>

      <header data-tour="job-details" className="relative mt-4 rounded-2xl border border-border bg-surface p-4 sm:mt-6 sm:p-8">
        {!job.is_demo ? (
          // Phones: Save + Share sit in the card's corner; Apply lives in the sticky bar at the bottom.
          <div className="absolute right-2 top-2 flex items-center sm:hidden">
            <SaveJobButton jobId={job.id} title={job.title} />
            <ShareMenu share={share}>
              <Button variant="ghost" size="icon" className="size-11" aria-label="Share job"><Share2 className="size-4" aria-hidden /></Button>
            </ShareMenu>
          </div>
        ) : null}
        <div className="flex flex-col gap-3 sm:gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex gap-3 sm:gap-5">
            <span className="shrink-0 sm:hidden"><DbCompanyLogo name={employer.name ?? "?"} url={employer.logoUrl} size="xs" /></span>
            <span className="hidden shrink-0 sm:block"><DbCompanyLogo name={employer.name ?? "?"} url={employer.logoUrl} size="lg" /></span>
            <div className="min-w-0">
              <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-sm sm:text-base", !job.is_demo && "pr-20 sm:pr-0")}>
                {employer.slug ? <Link preload={false} to="/companies/$slug" params={{ slug: employer.slug }} className="font-medium text-muted-foreground hover:text-primary">{employer.name}</Link> : employer.name ? <span className="font-medium text-muted-foreground">{employer.name}</span> : null}
                {job.post_type === "featured" ? <FeaturedBadge /> : null}
                {level ? <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-ink">{level}</span> : null}
                {job.is_demo ? <SampleTag /> : null}
                {!job.is_demo ? <ReferralBonusBadge bonus={job.referral_bonus} /> : null}
              </div>
              <h1 className="mt-1 text-lg font-bold leading-snug text-ink sm:text-[2rem] sm:leading-tight">{job.title}</h1>
              <dl className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground sm:mt-4 sm:gap-x-5 sm:gap-y-2 sm:text-sm">
                <dd className="flex items-center gap-1"><MapPin className="size-3.5 shrink-0 sm:size-4" aria-hidden />{jobLocationName(job)} · {ARRANGEMENT_LABEL[job.work_arrangement]}</dd>
                <dd className="flex items-center gap-1"><Briefcase className="size-3.5 shrink-0 sm:size-4" aria-hidden />{EMPLOYMENT_LABEL[job.employment_type]}</dd>
                <dd className="flex items-center gap-1"><Clock className="size-3.5 shrink-0 sm:size-4" aria-hidden />{job.published_at ? <time dateTime={job.published_at} title={`Posted ${new Date(job.published_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`}>{postedAgo(job.published_at)}</time> : postedAgo(job.published_at)}</dd>
              </dl>
              {salary ? <p className="nums mt-2 text-base font-bold text-ink sm:mt-4 sm:text-xl">{salary}</p> : null}
              {match?.tier ? <div className="mt-3 flex flex-wrap items-center gap-1.5"><MatchBadge tier={match.tier} reasons={matchReasonList} />{matchReasonList.map(reason => <span key={reason} className="rounded-md bg-muted px-2 py-1 text-xs text-foreground">{reason}</span>)}</div> : null}
            </div>
          </div>

          <div className="flex flex-col gap-2 empty:hidden lg:shrink-0">{savedQuick && !session && !jobClosed && !ref ? (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm">
              <p className="font-medium text-ink">Your application is saved — enter the code from your email</p>
              <Button variant="link" className="h-auto px-0" onClick={() => { setQuickMode(true); setApplyOpen(true); }}>Enter code</Button>
            </div>
          ) : null}<div className={cn("flex gap-2", !job.is_demo && !needsResume && "max-sm:hidden")}>
            {job.is_demo ? (
              <Button disabled variant="outline" className="min-h-12 h-auto flex-1 whitespace-normal px-3 py-2 text-sm text-muted-foreground lg:flex-none"><Lock className="size-4 shrink-0" aria-hidden />{SAMPLE_CLOSED}</Button>
            ) : needsResume ? (
              <div className="flex-1 rounded-xl border border-border bg-background p-3 text-sm lg:flex-none">
                <p className="font-medium text-ink">This job asks for a resume</p>
                <Button asChild variant="link" className="h-auto px-0"><Link to="/resume">Upload resume</Link></Button>
              </div>
            ) : (
              <Button data-tour="job-apply" size="lg" disabled={jobClosed || isApplied} onClick={onApply} className="h-12 flex-1 max-sm:hidden bg-primary px-8 text-primary-foreground hover:bg-primary-hover lg:flex-none">
                {jobClosed ? closedLabel : isApplied ? <><Check className="size-4" aria-hidden />Applied</> : "Apply now"}
              </Button>
            )}
            {!job.is_demo && session && !quickMode ? (
              <ApplyDialog open={applyOpen} onOpenChange={setApplyOpen} jobId={job.id} jobTitle={job.title} company={employer.name ?? "the employer"} usesScreening={!!prescreen.data && prescreen.data.mode !== "off"} onApplied={() => setJustApplied(true)} />
            ) : null}
            {!job.is_demo && !ref && (!session || quickMode) ? (
              <QuickApplyDialog open={applyOpen} onOpenChange={setApplyOpen} jobId={job.id} jobTitle={job.title} company={employer.name ?? "the employer"} usesScreening={!!prescreen.data && prescreen.data.mode !== "off"} resumeSaved={savedQuick} alertTarget={{ categorySlug: job.category_slug ?? undefined, marketSlug: job.market_slug ?? undefined }} onApplied={() => setJustApplied(true)} />
            ) : null}
            {!job.is_demo ? <span data-tour="job-save" className="max-sm:hidden"><SaveJobButton jobId={job.id} title={job.title} /></span> : null}
            <ShareMenu share={share}>
              <Button data-tour="job-share" size="lg" variant="outline" className={cn("h-12", !job.is_demo && "max-sm:hidden")} aria-label="Share job">
                <Share2 className="size-4" aria-hidden /><span className="hidden sm:inline">Share</span>
              </Button>
            </ShareMenu>
          </div>{interviewText ? <p className="max-w-sm text-xs text-muted-foreground">{interviewText}</p> : null}
          <ReferSomeone jobId={job.id} bonus={job.referral_bonus} eligible={!jobClosed && !job.is_demo && (!job.expires_at || new Date(job.expires_at).getTime() > Date.now())} share={share} />
          </div>
        </div>
      </header>
      {!job.is_demo ? (
        <>
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
            {needsResume ? (
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-ink">This job asks for a resume</p>
                <Button asChild size="lg" className="h-12 bg-primary text-primary-foreground hover:bg-primary-hover"><Link to="/resume">Upload resume</Link></Button>
              </div>
            ) : (
              <Button data-tour="job-apply" size="lg" disabled={jobClosed || isApplied} onClick={onApply} className="h-12 w-full bg-primary text-primary-foreground hover:bg-primary-hover">
                {jobClosed ? closedLabel : isApplied ? <><Check className="size-4" aria-hidden />Applied</> : "Apply now"}
              </Button>
            )}
          </div>
        </>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px] lg:gap-8">
        <article className="space-y-8 rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <Section title="About the role">
            <RichDescription value={job.description} />
          </Section>
          <Section title="More jobs like this">
            <ul className="space-y-2 text-sm text-primary">
              <li><Link to="/jobs/category/$slug" params={{ slug: job.category_slug }}>{categoryName(job.category_slug)} jobs</Link></li>
              {job.subcategory_slug && <li><Link to="/jobs/category/$slug/$sub" params={{ slug: job.category_slug, sub: job.subcategory_slug }}>{categoryLabel(job.category_slug, job.subcategory_slug)} jobs</Link></li>}
              {areaLink ? <li>{areaLink.kind === "location"
                ? <Link to="/jobs/location/$slug" params={{ slug: areaLink.slug }}>{areaLink.label}</Link>
                : <Link to="/jobs" search={{ loc: areaLink.loc }}>{areaLink.label}</Link>}</li> : null}
            </ul>
          </Section>
          {!job.is_demo && !jobClosed ? <div className="border-t border-border pt-4"><ReportJobButton jobId={job.id} signedIn={!!session} /></div> : null}
        </article>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:h-fit">
          {employer.slug ? (
            <div className="rounded-2xl border border-border bg-surface p-6">
              <div className="flex items-center gap-3">
                <DbCompanyLogo name={employer.name ?? "?"} url={employer.logoUrl} size="md" />
                <p className="font-semibold text-ink">{employer.name}</p>
              </div>
              <Link preload={false} to="/companies/$slug" params={{ slug: employer.slug }} className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-hover">
                View company <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          ) : null}

          <RememberBrowse target={{ categorySlug: job.category_slug, subcategorySlug: job.subcategory_slug ?? undefined, marketSlug: job.market_slug ?? undefined }} />
          <JobAlertBox
            dark
            target={{ categorySlug: job.category_slug, subcategorySlug: job.subcategory_slug ?? undefined, marketSlug: job.market_slug ?? undefined }}
            subtext={`New ${categoryName(job.category_slug).toLowerCase()} roles near ${job.city}, sent to your email.`}
          />
        </aside>
      </div>

      {similarRows.length ? (
        <section className="mt-16">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-2xl font-bold text-ink">Similar jobs</h2>
            <Link to="/jobs" search={{ category: job.category_slug }} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-hover">View all <ArrowRight className="size-4" aria-hidden /></Link>
          </div>
          <div className="mt-6 space-y-3">{similarRows.map((j, i) => <PublicJobCard key={j.id} job={j} index={i} />)}</div>
        </section>
      ) : null}
    </div>
  );
}
