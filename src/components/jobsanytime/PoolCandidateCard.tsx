import { Lock, MapPin } from "lucide-react";
import { MatchBadge } from "./MatchBadge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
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
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full flex-col gap-4 rounded-xl border border-border bg-surface p-4 text-left transition-shadow hover:shadow-md sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {rank ? <span className="nums w-6 shrink-0 text-center text-sm font-semibold text-muted-foreground">{rank}</span> : null}
        <Avatar className="size-11 shrink-0">
          <AvatarFallback className="bg-ink text-sm font-semibold text-ink-foreground">{initialsOf(c.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{c.name}</p>
          <p className="truncate text-sm text-muted-foreground">
            {c.current_title} · <span className="nums">{c.experience_years}</span> yrs
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="size-3.5" aria-hidden />
            {c.location} · Available {c.availability.toLowerCase()}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        {c.skills.slice(0, 2).map((s) => (
          <span key={s} className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-ink">{s}</span>
        ))}
        {locked ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Lock className="size-3.5" aria-hidden />Contact locked</span>
        ) : null}
        <span className={cn("shrink-0")}>
          <MatchBadge tier={c.tier} score={c.score} />
        </span>
      </div>
    </button>
  );
}
