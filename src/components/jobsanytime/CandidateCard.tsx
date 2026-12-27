import { cleanCut } from "./MatchCandidateCard";
import { Briefcase, MapPin, Sparkles } from "lucide-react";
import { MatchBadge } from "./MatchBadge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { jobTypeLabels, workModeLabels, type Candidate, type JobMatch } from "@/mocks";

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");
}

interface CandidateCardProps {
  candidate: Candidate;
  match?: JobMatch | undefined;
  className?: string | undefined;
}

export function CandidateCard({ candidate, match, className }: CandidateCardProps) {
  const rate =
    candidate.desired_salary_max > 1000
      ? `$${Math.round(candidate.desired_salary_min / 1000)}k–$${Math.round(candidate.desired_salary_max / 1000)}k/yr`
      : `$${candidate.desired_salary_min}–$${candidate.desired_salary_max}/hr`;

  return (
    <article
      className={cn(
        "rounded-xl border border-border bg-surface p-4 transition-shadow hover:shadow-card-hover sm:p-6",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <Avatar className="size-11">
          <AvatarFallback className="bg-ink text-sm font-semibold text-ink-foreground">
            {initials(candidate.full_name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold">{candidate.full_name}</h3>
          <p className="text-sm text-muted-foreground">{cleanCut(candidate.headline)}</p>
        </div>
      </div>

      {match ? (
        <div className="mt-3">
          <MatchBadge tier={match.tier} reasons={match.reasons} />
        </div>
      ) : null}

      <p className="mt-3 line-clamp-2 text-sm">{candidate.summary}</p>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <MapPin className="size-4" aria-hidden />
          {candidate.city}, {candidate.state}
        </span>
        <span className="flex items-center gap-1.5">
          <Briefcase className="size-4" aria-hidden />
          {jobTypeLabels[candidate.job_type]} · {workModeLabels[candidate.work_mode]}
        </span>
        <span className="nums flex items-center gap-1.5">
          <Sparkles className="size-4" aria-hidden />
          {candidate.experience_years} yrs experience
        </span>
      </div>

      <ul className="mt-4 flex flex-wrap gap-2">
        {candidate.skills.slice(0, 4).map((skill) => (
          <li
            key={skill}
            className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground"
          >
            {skill}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
        <p className="nums text-base font-semibold text-ink">{rate}</p>
        <p className="text-xs text-muted-foreground">
          {candidate.open_to_work ? "Open to work" : "Not actively looking"}
        </p>
      </div>
    </article>
  );
}
