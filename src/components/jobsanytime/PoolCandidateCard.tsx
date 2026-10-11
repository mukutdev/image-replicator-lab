import { hidesContact } from "@/lib/candidate-privacy";
import { Lock, MapPin } from "lucide-react";
import { MatchBadge } from "./MatchBadge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { displayName } from "@/lib/employer-contact";
import type { PoolCandidate } from "@/mocks";

export function initialsOf(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("");
}

/** Candidate row used on employer matches and search. */
export function PoolCandidateCard({
  c,
  rank,
  onOpen,
  locked,
}: {
  c: PoolCandidate;
  rank?: number | undefined;
  onOpen: () => void;
  locked?: boolean | undefined;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === "Enter") onOpen(); }}
      className="flex w-full cursor-pointer flex-col gap-4 rounded-xl border border-border bg-surface p-4 text-left transition-shadow hover:shadow-md sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {rank ? <span className="nums w-6 shrink-0 text-center text-sm font-semibold text-muted-foreground">{rank}</span> : null}
        <Avatar className="size-11 shrink-0">
          <AvatarFallback className="bg-ink text-sm font-semibold text-ink-foreground">{initialsOf(c.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{displayName(c.name, locked)}</p>
          <p className="truncate text-sm text-muted-foreground">
            {c.current_title} · <span className="nums">{c.experience_years}</span> yrs
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="size-3.5" aria-hidden />
            {c.location} · Available {c.availability.toLowerCase()}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:items-end">
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {c.skills.slice(0, 3).map((s) => (
            <span key={s} className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-ink">{s}</span>
          ))}
          <MatchBadge tier={c.tier} reasons={c.reasons} />
        </div>
        <p className="text-xs text-muted-foreground sm:text-right">{c.reasons.join(" · ")}</p>
        {hidesContact(c) ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Lock className="size-3.5" aria-hidden />Contact through JobsAnytime messages</span>
        ) : locked ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Lock className="size-3.5" aria-hidden />Phone, email & resume locked</span>
        ) : null}
      </div>
    </div>
  );
}
