import type { ReactNode } from "react";
import { GraduationCap, MapPin } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initialsOf } from "@/components/jobsanytime/PoolCandidateCard";
import { MatchBadge } from "@/components/jobsanytime/MatchBadge";
import type { CandidateCardExtras, MatchedCandidate } from "@/lib/matching";

const MAX_SKILLS = 8;
const MAX_EXPERIENCE = 3;
const MAX_REASONS = 4;

function formatSpan(start?: string | null, end?: string | null) {
  const s = start?.trim();
  const e = end?.trim();
  if (!s && !e) return "";
  return `${s || "—"}–${e || "present"}`;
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
    <article className="rounded-xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-11 shrink-0">
            <AvatarFallback className="bg-ink text-sm font-semibold text-ink-foreground">{initialsOf(c.display_name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="flex items-center gap-2 truncate font-semibold text-ink">
              {onView ? (
                <button type="button" onClick={onView} className="truncate text-left hover:text-primary hover:underline">{c.display_name}</button>
              ) : (
                <span className="truncate">{c.display_name}</span>
              )}
              {extras?.recently_active ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-match-strong px-2 py-0.5 text-[11px] font-semibold text-match-strong-foreground">
                  <span className="size-1.5 rounded-full bg-current" aria-hidden />Active
                </span>
              ) : null}
            </p>
            {c.headline ? <p className="truncate text-sm text-muted-foreground">{c.headline}</p> : null}
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
              {place ? <span className="inline-flex items-center gap-1"><MapPin className="size-3" aria-hidden />{place}</span> : null}
              {c.years_experience != null ? <span className="nums">{c.years_experience} yrs experience</span> : null}
              {extras?.education_level ? <span className="inline-flex items-center gap-1"><GraduationCap className="size-3" aria-hidden />{extras.education_level}</span> : null}
            </p>
          </div>
        </div>
        {showTier && c.tier ? <MatchBadge tier={c.tier} reasons={c.reasons} className="shrink-0" /> : null}
      </div>

      {c.reasons.length ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {c.reasons.slice(0, maxReasons).map((r) => (
            <span key={r} className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{r}</span>
          ))}
        </div>
      ) : null}

      {skills.length ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {skills.map((s) => (
            <span key={s} className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs text-ink">{s}</span>
          ))}
          {c.skills.length > MAX_SKILLS ? <span className="nums rounded-full px-1.5 py-0.5 text-xs text-muted-foreground">+{c.skills.length - MAX_SKILLS} more</span> : null}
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

      {action || extraAction ? <div className="mt-4 flex flex-wrap items-center gap-2">{action}{extraAction}</div> : null}
    </article>
  );
}
