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
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl" onCloseAutoFocus={(e) => e.preventDefault()}>
        {c ? (
          <>
            <SheetHeader className="text-left">
              <div className="flex items-center justify-between gap-3 pr-8">
                <SheetTitle className="flex min-w-0 items-center gap-3">
                  <ApplicantAvatar name={displayName(c.display_name)} seed={c.candidate_id} className="size-11" />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 truncate">
                      {displayName(c.display_name)}
                      {x?.recently_active ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-match-strong px-2 py-0.5 text-[11px] font-semibold text-match-strong-foreground">
                          <span className="size-1.5 rounded-full bg-current" aria-hidden />Active
                        </span>
                      ) : null}
                    </span>
                    {c.headline ? <SheetDescription className="truncate">{c.headline}</SheetDescription> : null}
                  </span>
                </SheetTitle>
                <div className="flex shrink-0 items-center gap-1">
                  <Button variant="outline" size="icon" aria-label="Previous candidate" disabled={index <= 0} onClick={() => { const p = candidates[index - 1]; if (p) onSelect(p.candidate_id); }}>
                    <ChevronLeft className="size-4" />
                  </Button>
                  <span className="nums px-1 text-xs text-muted-foreground">{index + 1} of {candidates.length}</span>
                  <Button variant="outline" size="icon" aria-label="Next candidate" disabled={index >= candidates.length - 1} onClick={() => { const n = candidates[index + 1]; if (n) onSelect(n.candidate_id); }}>
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            </SheetHeader>

            <div className="space-y-5 px-4 pb-6">
              {userId ? <ContactAllowanceBanner userId={userId} /> : null}
              <ReferredByChip name={c.referred_by_name} bonus={c.referral_bonus} flagged={c.referral_flagged} />
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {place ? <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{place}</span> : null}
                {c.years_experience != null ? <span className="nums">{c.years_experience} yrs experience</span> : null}
                {x?.education_level ? <span className="inline-flex items-center gap-1"><GraduationCap className="size-3.5" aria-hidden />{x.education_level}</span> : null}
              </p>

              {c.tier ? (
                <div className="space-y-2">
                  <MatchBadge tier={c.tier} reasons={c.reasons} />
                  {c.reasons.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {c.reasons.slice(0, 4).map((r) => (
                        <span key={r} className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{r}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {c.skills.length ? (
                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Skills</h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {c.skills.slice(0, 12).map((s) => <span key={s} className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs text-ink">{s}</span>)}
                  </div>
                </section>
              ) : null}

              {c.experience.length ? (
                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Work history</h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-foreground">
                    {c.experience.map((e, i) => (
                      <li key={`${e.title}-${e.company}-${i}`}>
                        <span className="font-medium text-ink">{e.title}</span>
                        {e.company ? ` · ${e.company}` : ""}
                        {e.start || e.end ? ` · ${[e.start, e.end].filter(Boolean).join("–")}` : ""}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {showFindMore ? (
                <section className="rounded-xl border border-border bg-background p-4">
                  <p className="font-semibold text-ink">Find more people like {firstName(displayName(c.display_name))}</p>
                  <p className="mt-1 text-sm text-muted-foreground">Post a job to reach job seekers who match.</p>
                  <Button asChild size="sm" className="mt-3"><Link to="/employer/jobs/new">Post a job</Link></Button>
                </section>
              ) : null}

              {action || extraAction ? <div className="flex flex-wrap items-center gap-2">{action?.(c)}{extraAction?.(c)}</div> : null}
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
