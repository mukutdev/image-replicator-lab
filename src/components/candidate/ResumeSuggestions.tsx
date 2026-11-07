import { Check, ChevronDown, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { ResumeContent } from "@/lib/resume-builder";
import { chipDiff, summaryLine, wordDiff, type Decision, type SuggestionPart } from "@/lib/resume-suggestions";

export interface Proposal {
  before: ResumeContent;
  after: ResumeContent;
  parts: SuggestionPart[];
  tips: string[];
  cached: boolean;
}

function Diff({ a, b }: { a: string; b: string }) {
  return (
    <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
      {wordDiff(a, b).map((p, i) =>
        p.added ? <ins key={i} className="rounded-sm bg-diff-add px-0.5 text-diff-add-foreground no-underline">{p.value}</ins>
        : p.removed ? <del key={i} className="rounded-sm bg-diff-del px-0.5 text-diff-del-foreground line-through">{p.value}</del>
        : <span key={i}>{p.value}</span>)}
    </p>
  );
}

function PartBody({ part, p }: { part: SuggestionPart; p: Proposal }) {
  if (part.key === "headline") return <Diff a={p.before.headline} b={p.after.headline} />;
  if (part.key === "summary") return <Diff a={p.before.summary} b={p.after.summary} />;
  if (part.key === "skills") {
    const d = chipDiff(p.before.skills, p.after.skills);
    return (
      <div className="flex flex-wrap gap-1.5">
        {d.kept.map((s) => <span key={`k-${s}`} className="rounded-full bg-muted px-2.5 py-1 text-xs text-ink">{s}</span>)}
        {d.added.map((s) => <span key={`a-${s}`} className="rounded-full bg-diff-add px-2.5 py-1 text-xs font-medium text-diff-add-foreground">+ {s}</span>)}
        {d.removed.map((s) => <span key={`r-${s}`} className="rounded-full bg-diff-del px-2.5 py-1 text-xs text-diff-del-foreground line-through">{s}</span>)}
      </div>
    );
  }
  const i = Number(part.key.slice(4));
  const b = p.before.experience[i]?.bullets ?? [];
  const a = p.after.experience[i]?.bullets ?? [];
  const rows = Math.max(a.length, b.length);
  return (
    <ul className="space-y-2">
      {Array.from({ length: rows }, (_, k) => (
        <li key={k} className="flex gap-2"><span aria-hidden className="text-muted-foreground">•</span><Diff a={b[k] ?? ""} b={a[k] ?? ""} /></li>
      ))}
    </ul>
  );
}

export function ResumeSuggestions({ proposal, decisions, onDecide, onAcceptAll, onRejectAll, onRequestClose, onGoTo }: {
  proposal: Proposal | null;
  decisions: Record<string, Decision>;
  onDecide: (key: string, d: Decision | null) => void;
  onAcceptAll: () => void;
  onRejectAll: () => void;
  onRequestClose: () => void;
  onGoTo: (tip: string) => void;
}) {
  const changed = proposal?.parts.filter((x) => x.changed) ?? [];
  const unchanged = proposal?.parts.filter((x) => !x.changed) ?? [];
  const undecided = changed.some((x) => !decisions[x.key]);
  return (
    <Sheet open={!!proposal} onOpenChange={(o) => { if (!o) onRequestClose(); }}>
      <SheetContent side="right" className="flex h-full w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-border p-4 text-left">
          <SheetTitle>AI suggestions</SheetTitle>
          <SheetDescription>{proposal ? summaryLine(proposal.parts) : ""}</SheetDescription>
          {proposal?.cached ? <p className="text-xs text-muted-foreground">Same text as before, showing your last suggestions (free)</p> : null}
          {changed.length ? (
            <div className="flex flex-wrap gap-2 pt-2">
              <Button className="min-h-11" onClick={onAcceptAll} disabled={!undecided}>Accept all</Button>
              <Button variant="outline" className="min-h-11" onClick={onRejectAll} disabled={!undecided}>Reject all</Button>
            </div>
          ) : null}
        </SheetHeader>
        {proposal ? (
          <div className="space-y-3 p-4">
            {changed.length === 0 ? <p className="rounded-lg bg-muted p-3 text-sm text-ink">No changes this time. Your text already reads well.</p> : null}
            {changed.map((part) => {
              const d = decisions[part.key];
              return (
                <section key={part.key} className="rounded-xl border border-border bg-card p-3" aria-label={part.label}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">{part.label}</h3>
                    {d ? (
                      <span className="flex items-center gap-1 text-sm">
                        <span className={d === "accepted" ? "font-medium text-primary" : "text-muted-foreground"}>{d === "accepted" ? <><Check className="mr-1 inline size-4" />Accepted</> : "Rejected"}</span>
                        <Button variant="link" className="h-auto min-h-11 px-1" onClick={() => onDecide(part.key, null)}>Undo</Button>
                      </span>
                    ) : null}
                  </div>
                  {!d ? (
                    <>
                      <div className="mt-2"><PartBody part={part} p={proposal} /></div>
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" className="min-h-11" onClick={() => onDecide(part.key, "accepted")}>Accept</Button>
                        <Button size="sm" variant="outline" className="min-h-11" onClick={() => onDecide(part.key, "rejected")}>Reject</Button>
                      </div>
                    </>
                  ) : null}
                </section>
              );
            })}
            {proposal.tips.length ? (
              <div className="rounded-xl border border-border bg-muted/50 p-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Lightbulb className="size-4 text-primary" />Make it even stronger</p>
                <ul className="mt-2 divide-y divide-border">
                  {proposal.tips.map((t, i) => (
                    <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm text-ink">
                      <span className="min-w-0 flex-1">{t}</span>
                      <Button variant="link" className="h-auto min-h-11 px-1" onClick={() => onGoTo(t)}>Go to section</Button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {unchanged.length ? (
              <details className="rounded-xl border border-border p-3 text-sm">
                <summary className="flex min-h-11 cursor-pointer items-center gap-1 text-muted-foreground"><ChevronDown className="size-4" />{unchanged.length} unchanged</summary>
                <ul className="mt-1 space-y-1 text-muted-foreground">{unchanged.map((u) => <li key={u.key}>{u.label} · no changes</li>)}</ul>
              </details>
            ) : null}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
