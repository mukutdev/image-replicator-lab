import { Link } from "@tanstack/react-router";
import { Check, Lock, Mail, MapPin, Phone, Sparkles, Star } from "lucide-react";
import { toast } from "sonner";
import { MatchBadge } from "./MatchBadge";
import { initialsOf } from "./PoolCandidateCard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { PoolCandidate } from "@/mocks";

export function CandidateProfileSheet({
  c,
  onClose,
  locked,
}: {
  c: PoolCandidate | null;
  onClose: () => void;
  locked?: boolean | undefined;
}) {
  return (
    <Sheet open={!!c} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {c ? (
          <>
            <SheetHeader className="text-left">
              <div className="flex items-center gap-3">
                <Avatar className="size-14">
                  <AvatarFallback className="bg-ink text-base font-semibold text-ink-foreground">{initialsOf(c.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <SheetTitle>{c.name}</SheetTitle>
                  <SheetDescription>{c.current_title}</SheetDescription>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3.5" />{c.location}</p>
                </div>
              </div>
              <div className="pt-2"><MatchBadge tier={c.tier} score={c.score} /></div>
            </SheetHeader>

            <div className="space-y-6 px-4 pb-6">
              <section className="rounded-lg bg-primary/5 p-4">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-ink"><Sparkles className="size-4 text-primary" />Why this match</h3>
                <ul className="mt-3 space-y-2">
                  {c.reasons.map((r) => (
                    <li key={r} className="flex items-start gap-2 text-sm text-foreground"><Check className="mt-0.5 size-4 shrink-0 text-match-strong-foreground" />{r}</li>
                  ))}
                  <li className="flex items-start gap-2 text-sm text-foreground"><Check className="mt-0.5 size-4 shrink-0 text-match-strong-foreground" /><span className="nums">{c.experience_years}</span>&nbsp;years of relevant experience</li>
                </ul>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Resume summary</h3>
                <p className="mt-2 text-sm text-foreground">{c.summary}</p>
                <ul className="mt-4 space-y-3">
                  {c.history.map((h) => (
                    <li key={h.role + h.company} className="border-l-2 border-border pl-3">
                      <p className="text-sm font-semibold text-ink">{h.role}</p>
                      <p className="text-xs text-muted-foreground">{h.company} · {h.years}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Skills</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {c.skills.map((s) => <span key={s} className="rounded-full bg-muted px-3 py-1 text-xs text-ink">{s}</span>)}
                </div>
                <p className="mt-3 text-sm text-muted-foreground">Looking for {c.job_type.toLowerCase()} · Available {c.availability.toLowerCase()}</p>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contact</h3>
                {locked ? (
                  <div className="mt-2 rounded-lg border border-dashed border-border p-4">
                    <p className="flex items-center gap-2 text-sm text-muted-foreground"><Lock className="size-4" />•••••@example.com · (•••) •••-••••</p>
                    <p className="mt-2 text-sm text-foreground">Upgrade to contact this candidate directly.</p>
                    <Button asChild size="sm" variant="outline" className="mt-3"><Link to="/employer/billing">Upgrade to contact</Link></Button>
                  </div>
                ) : (
                  <div className="mt-2 space-y-1 text-sm">
                    <p className="flex items-center gap-2"><Mail className="size-4 text-muted-foreground" />{c.email}</p>
                    <p className="nums flex items-center gap-2"><Phone className="size-4 text-muted-foreground" />{c.phone}</p>
                  </div>
                )}
              </section>

              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => toast.success(`Message sent to ${c.name}`)}>Contact</Button>
                <Button variant="outline" onClick={() => toast.success(`${c.name} shortlisted`)}><Star className="size-4" />Shortlist</Button>
              </div>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
