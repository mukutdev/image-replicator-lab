import { ApplicantAvatar } from "@/components/employer/ApplicantAvatar";
import { applicantName as displayName } from "@/lib/applicant-name";
import type { ReactNode } from "react";
import { GraduationCap, MapPin } from "lucide-react";
import { MatchBadge } from "@/components/jobsanytime/MatchBadge";
import type { CandidateCardExtras, MatchedCandidate } from "@/lib/matching";

const MAX_SKILLS = 6;
const MAX_EXPERIENCE = 3;
const MAX_REASONS = 4;

/** Aron #48: resume dates in the future are shown as "present" (end) or left out (start). */
const yearOf = (v?: string) => { const m = v?.match(/(19|20)\d{2}/); return m ? Number(m[0]) : null; };
export function formatSpan(start?: string | null, end?: string | null, now = new Date()) {
  const thisYear = now.getFullYear();
  let s = start?.trim();
  let e = end?.trim();
  if (s && (yearOf(s) ?? 0) > thisYear) s = "";
  if (e && (yearOf(e) ?? 0) > thisYear) e = "";
  if (!s && !e) return "";
  return `${s || "—"}–${e || "present"}`;
}
/** Aron #48: a headline cut at the 120-character limit ends on a whole word with "…". */
export function cleanCut(text: string, limit = 120) {
  const t = text.trim();
  if (t.length < limit) return t;
  const cut = t.slice(0, limit);
  const at = cut.lastIndexOf(" ");
  return `${(at > limit * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:.-]+$/, "")}…`;
}

/**
 * Shared card for matched/searched candidates. display_name is already masked
 * by the server ("Sarah K.") unless the seeker applied — never load more.
 */
export function MatchCandidateCard({ candidate, showTier = false, maxReasons = MAX_REASONS, action, extraAction, extras, onView }: { candidate: MatchedCandidate; showTier?: boolean; maxReasons?: number; action?: ReactNode; extraAction?: ReactNode; extras?: CandidateCardExtras | undefined; onView?: (() => void) | undefined }) {
  const c = candidate;
  const place = [c.city, c.state].filter(Boolean).join(", ");
  const skills = c.skills.slice(0, MAX_SKILLS);
  const experience = c.experience.slice(0, MAX_EXPERIENCE);
  return (
    <article className="job-card-lift flex h-full flex-col rounded-xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div data-tour={!c.applied ? "candidate-preview" : undefined} className="flex min-w-0 items-center gap-3">
          <ApplicantAvatar name={displayName(c.display_name)} seed={c.candidate_id} className="size-11" />
          <div className="min-w-0">
            <p className="flex items-center gap-2 truncate font-semibold text-ink">
              {onView ? (
                <button type="button" onClick={onView} className="truncate text-left hover:text-primary hover:underline">{displayName(c.display_name)}</button>
              ) : (
                <span className="truncate">{displayName(c.display_name)}</span>
              )}
              {extras?.recently_active ? (
                <span role="img" aria-label="Active in the last 14 days" title="Active in the last 14 days" className="size-2 shrink-0 rounded-full bg-success-dot" />
              ) : null}
            </p>
            {c.headline ? <p className="truncate text-sm text-muted-foreground" title={c.headline}>{cleanCut(c.headline)}</p> : null}
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
              {place ? <span className="inline-flex items-center gap-1"><MapPin className="size-3" aria-hidden />{place}</span> : null}
              {c.years_experience != null ? <span className="nums">{c.years_experience} yrs experience</span> : null}
              {extras?.education_level ? <span className="inline-flex items-center gap-1"><GraduationCap className="size-3" aria-hidden />{extras.education_level}</span> : null}
            </p>
          </div>
        </div>
        {showTier && c.tier ? <MatchBadge tourTarget="candidate-tier" tier={c.tier} reasons={c.reasons} className="shrink-0" /> : null}
      </div>

      {c.reasons.length ? (
        <p data-tour="candidate-reasons" className="mt-3 text-xs text-muted-foreground">{c.reasons.slice(0, maxReasons).join(" · ")}</p>
      ) : null}

      {skills.length ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {skills.map((s) => (
            <span key={s} className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs text-ink">{s}</span>
          ))}
          {c.skills.length > MAX_SKILLS ? <span className="nums rounded-full px-1.5 py-0.5 text-xs text-muted-foreground">+{c.skills.length - MAX_SKILLS}</span> : null}
        </div>
      ) : null}

      {experience.length ? (
        <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
          {experience.map((e, i) => {
            const span = formatSpan(e.start, e.end);
            return (
              <li key={`${e.title}-${e.company}-${i}`} className="truncate">
                <span className="font-medium text-ink">{e.title}</span>
                {e.company ? ` · ${e.company}` : ""}
                {span ? ` · ${span}` : ""}
              </li>
            );
          })}
        </ul>
      ) : null}

      {action || extraAction ? <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">{action ? <span data-tour={!c.applied && !c.invited ? "candidate-invite" : undefined} className="inline-flex">{action}</span> : null}{extraAction ? <span data-tour="candidate-message" className="inline-flex">{extraAction}</span> : null}</div> : null}
    </article>
  );
}
