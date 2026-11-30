import { ProfileCard, ProfileHeader, ProfileSections, profileHeroButton } from "@/components/profiles/ProfilePresentation";
import { ContactAllowanceBanner } from "./ContactAllowanceBanner";
import { ApplicantAvatar } from "@/components/employer/ApplicantAvatar";
import { applicantName as displayName } from "@/lib/applicant-name";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, GraduationCap, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MatchBadge } from "@/components/jobsanytime/MatchBadge";
import type { CandidateCardExtras, MatchedCandidate } from "@/lib/matching";
import { ReferredByChip } from "@/components/jobsanytime/ReferralBonus";

const firstName = (display: string) => display.trim().split(/\s+/)[0] ?? display;

/**
 * Candidate detail for Suggested candidates and Find candidates, with
 * Previous / Next through the visible list, like the Applicants panel.
 */
export function CandidateDetailSheet({
  candidates,
  userId,
  currentId,
  onSelect,
  onClose,
  extras,
  showFindMore = false,
  action,
  extraAction,
}: {
  candidates: MatchedCandidate[];
  userId?: string;
  currentId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
  extras?: Map<string, CandidateCardExtras> | undefined;
  /** Employer has no live paid post: offer "Find more people like …". */
  showFindMore?: boolean;
  action?: ((c: MatchedCandidate) => ReactNode) | undefined;
  extraAction?: ((c: MatchedCandidate) => ReactNode) | undefined;
}) {
  const index = currentId ? candidates.findIndex((c) => c.candidate_id === currentId) : -1;
  const c = index >= 0 ? candidates[index] : null;
  const x = c ? extras?.get(c.candidate_id) : undefined;
  const place = c ? [c.city, c.state].filter(Boolean).join(", ") : "";

  return (
    <Sheet open={!!c} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full overflow-y-auto rounded-none bg-background p-4 sm:max-w-4xl sm:rounded-l-2xl sm:p-6 [&>button]:z-10" onCloseAutoFocus={(e) => e.preventDefault()}>
        {c ? (
          <>
            <SheetHeader className="sr-only"><SheetTitle>{displayName(c.display_name)}</SheetTitle><SheetDescription>Job seeker profile</SheetDescription></SheetHeader>
            <div className="mb-4 flex justify-end pr-8">                <div className="flex shrink-0 items-center gap-1">
                  <Button variant="outline" size="icon" aria-label="Previous candidate" disabled={index <= 0} onClick={() => { const p = candidates[index - 1]; if (p) onSelect(p.candidate_id); }}>
                    <ChevronLeft className="size-4" />
                  </Button>
                  <span className="nums px-1 text-xs text-muted-foreground">{index + 1} of {candidates.length}</span>
                  <Button variant="outline" size="icon" aria-label="Next candidate" disabled={index >= candidates.length - 1} onClick={() => { const n = candidates[index + 1]; if (n) onSelect(n.candidate_id); }}>
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
</div>
            <ProfileHeader userId={c.candidate_id} name={displayName(c.display_name)} headline={c.headline} location={place} years={c.years_experience} degree={x?.education_level}
              badge={c.tier ? <MatchBadge tier={c.tier} reasons={c.reasons} className="bg-profile-on-hero text-profile-action" /> : null}
              actions={action || extraAction ? <div className="flex flex-wrap gap-2 [&_button]:min-h-11 [&_button]:border-profile-on-hero/30 [&_button]:bg-profile-on-hero [&_button]:text-profile-action">{action?.(c)}{extraAction?.(c)}</div> : null} />
            <div className="space-y-5 pb-6">
              {userId ? <ContactAllowanceBanner userId={userId} /> : null}
              <ReferredByChip name={c.referred_by_name} bonus={c.referral_bonus} flagged={c.referral_flagged} />
              <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <ProfileSections content={{ experience: c.experience, skills: c.skills, job_titles: c.recent_titles }} />
                <aside className="space-y-5">{c.reasons.length ? <ProfileCard title="Why this match"><ul className="space-y-2 text-sm text-foreground">{c.reasons.slice(0, 4).map(r => <li key={r} className="break-words">{r}</li>)}</ul></ProfileCard> : null}{x?.recently_active ? <p className="text-xs text-muted-foreground">Active in the last 14 days</p> : null}</aside>
              </div>
              {showFindMore ? (
                <section className="rounded-2xl border border-profile-border bg-surface p-6 shadow-sm">
                  <p className="font-semibold text-ink">Find more people like {firstName(displayName(c.display_name))}</p>
                  <p className="mt-1 text-sm text-muted-foreground">Post a job to reach job seekers who match.</p>
                  <Button asChild size="sm" className="mt-3"><Link to="/employer/jobs/new">Post a job</Link></Button>
                </section>
              ) : null}

            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
