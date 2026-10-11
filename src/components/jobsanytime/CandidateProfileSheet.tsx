import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Check, Download, Lock, Mail, MapPin, MessageSquare, Phone, Sparkles, Star } from "lucide-react";
import { toast } from "sonner";
import { MatchBadge } from "./MatchBadge";
import { UpgradeDialog } from "./UpgradeDialog";
import { initialsOf } from "./PoolCandidateCard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { contactLocked, displayName, setContactDraft } from "@/lib/employer-contact";
import { hidesContact } from "@/lib/candidate-privacy";
import { employerJobMatches, type PoolCandidate } from "@/mocks";

export function CandidateProfileSheet({
  c,
  onClose,
  locked,
}: {
  c: PoolCandidate | null;
  onClose: () => void;
  locked?: boolean | undefined;
}) {
  const navigate = useNavigate();
  const [upgrade, setUpgrade] = useState(false);

  const sendMessage = (p: PoolCandidate) => {
    if (contactLocked) return setUpgrade(true);
    const job = employerJobMatches.find((j) => j.job_id === p.job_id)?.title ?? p.current_title;
    setContactDraft(p, job);
    onClose();
    void navigate({ to: "/employer/messages" });
  };

  return (
    <>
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
                    <SheetTitle>{displayName(c.name, locked)}</SheetTitle>
                    <SheetDescription>{c.current_title} · <span className="nums">{c.experience_years}</span> yrs</SheetDescription>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3.5" />{c.location} · Available {c.availability.toLowerCase()}</p>
                  </div>
                </div>
                <div className="pt-2"><MatchBadge tier={c.tier} reasons={c.reasons} /></div>
              </SheetHeader>

              <div className="space-y-6 px-4 pb-6">
                <section className="rounded-lg bg-primary/5 p-4">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-ink"><Sparkles className="size-4 text-primary" />Why this match</h3>
                  <ul className="mt-3 space-y-2">
                    {c.reasons.map((r) => (
                      <li key={r} className="flex items-start gap-2 text-sm text-foreground"><Check className="mt-0.5 size-4 shrink-0 text-match-strong-foreground" />{r}</li>
                    ))}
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
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Top skills</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {c.skills.map((s) => <span key={s} className="rounded-full bg-muted px-3 py-1 text-xs text-ink">{s}</span>)}
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">Looking for {c.job_type.toLowerCase()} · Available {c.availability.toLowerCase()}</p>
                </section>

                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contact</h3>
                  {hidesContact(c) ? (
                    <div className="mt-2 rounded-lg border border-dashed border-border p-4">
                      <p className="flex items-center gap-2 text-sm text-ink"><MessageSquare className="size-4 text-muted-foreground" />Contact through JobsAnytime messages</p>
                      <p className="mt-1 text-xs text-muted-foreground">This candidate keeps their phone and email private.</p>
                    </div>
                  ) : locked ? (
                    <div className="mt-2 rounded-lg border border-dashed border-border p-4">
                      <p className="flex items-center gap-2 text-sm text-muted-foreground"><Lock className="size-4" />Full name · •••••@example.com · (•••) •••-••••</p>
                      <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><Lock className="size-4" />Resume download</p>
                      <Button asChild size="sm" variant="outline" className="mt-3"><Link to="/employer/billing">Upgrade to contact</Link></Button>
                    </div>
                  ) : (
                    <div className="mt-2 space-y-1 text-sm">
                      <p className="flex items-center gap-2"><Mail className="size-4 text-muted-foreground" />{c.email}</p>
                      <p className="nums flex items-center gap-2"><Phone className="size-4 text-muted-foreground" />{c.phone}</p>
                      <Button size="sm" variant="ghost" className="-ml-2" onClick={() => toast("Resume download comes later")}><Download className="size-4" />Download resume</Button>
                    </div>
                  )}
                </section>

                <div className="flex gap-2">
                  <Button className="flex-1" onClick={() => sendMessage(c)}><MessageSquare className="size-4" />Send message</Button>
                  <Button variant="outline" onClick={() => toast.success(`${displayName(c.name, locked)} shortlisted`)}><Star className="size-4" />Shortlist</Button>
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
      <UpgradeDialog open={upgrade} onOpenChange={setUpgrade} />
    </>
  );
}
