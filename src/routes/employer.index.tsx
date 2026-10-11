import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Briefcase,
  Check,
  Eye,
  FileText,
  MapPin,
  MessageSquare,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { CandidateProfileSheet } from "@/components/jobsanytime/CandidateProfileSheet";
import { UpgradeDialog } from "@/components/jobsanytime/UpgradeDialog";
import { contactLocked, detailsLocked, displayName } from "@/lib/employer-contact";
import { MatchBadge, StatusPill } from "@/components/jobsanytime";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import {
  candidatePool,
  currentEmployer,
  type PoolCandidate,
  employerJobMatches,
  employerRecentApplications,
  employerStats,
  type MatchedCandidate,
} from "@/mocks";

export const Route = createFileRoute("/employer/")({
  head: () => pageHead("Employer dashboard", "Your jobs, AI candidate matches and applications at a glance."),
  component: EmployerDashboard,
});

const statIcons: LucideIcon[] = [Briefcase, FileText, Sparkles, Eye];

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("");
}

function EmployerDashboard() {
  const [shortlisted, setShortlisted] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setShortlisted((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const [open, setOpen] = useState<PoolCandidate | null>(null);
  const [upgrade, setUpgrade] = useState(false);
  const contact = (c: MatchedCandidate) => {
    if (contactLocked) return setUpgrade(true);
    setOpen(candidatePool.find((p) => p.id === c.id) ?? null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <CandidateProfileSheet c={open} onClose={() => setOpen(null)} locked={detailsLocked} />
      <UpgradeDialog open={upgrade} onOpenChange={setUpgrade} />
      <div>
        <p className="text-sm font-medium text-muted-foreground">{currentEmployer.company_name}</p>
        <h1 className="mt-1 text-2xl font-bold text-ink sm:text-[32px] sm:leading-tight">Hiring overview</h1>
      </div>

      {/* AI matches */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
              <Sparkles className="size-3.5" aria-hidden /> AI matching
            </p>
            <h2 className="mt-1 text-2xl font-bold text-ink sm:text-[32px] sm:leading-tight">We found candidates for you</h2>
            <p className="text-sm text-muted-foreground">Top matches for each active job, ranked by fit.</p>
          </div>
        </div>

        <div className="space-y-4">
          {employerJobMatches.map((j) => (
            <article key={j.job_id} className="rounded-xl border border-border bg-surface">
              <header className="flex flex-col gap-2 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-ink">{j.title}</h3>
                  <p className="nums text-sm text-muted-foreground">
                    <span className="font-semibold text-ink">{j.total}</span> candidates match ·{" "}
                    <span className="font-semibold text-match-strong-foreground">{j.strong} strong</span> ·{" "}
                    {j.active} actively looking
                  </p>
                </div>
                <Link to="/employer/matches" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:text-primary-hover">
                  View all matches <ArrowRight className="size-4" aria-hidden />
                </Link>
              </header>
              <div className="grid gap-3 p-4 md:grid-cols-3">
                {j.top.map((c) => (
                  <MatchCandidate key={c.id} c={c} shortlisted={shortlisted.has(c.id)} onShortlist={() => toggle(c.id)} onContact={() => contact(c)} />
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {employerStats.map((s, i) => {
          const Icon = statIcons[i] ?? Briefcase;
          const up = s.trend >= 0;
          return (
            <div key={s.label} className="rounded-xl border border-border bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <Icon className="size-5 text-primary" aria-hidden />
              </div>
              <p className="nums mt-2 text-2xl font-bold text-ink">{s.value}</p>
              <p className="mt-1 flex items-center gap-1 text-xs">
                <span className={cn("nums inline-flex items-center gap-0.5 font-semibold", up ? "text-match-strong-foreground" : "text-destructive")}>
                  {up ? <TrendingUp className="size-3.5" aria-hidden /> : <TrendingDown className="size-3.5" aria-hidden />}
                  {s.label === "Active jobs" ? `+${s.trend}` : `${up ? "+" : ""}${s.trend}%`}
                </span>
                <span className="text-muted-foreground">{s.label === "Active jobs" ? "this week" : s.hint}</span>
              </p>
            </div>
          );
        })}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Recent applications */}
        <section className="min-w-0 rounded-xl border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-base font-semibold text-ink">Recent applications</h2>
            <Link to="/employer/jobs" className="text-sm font-semibold text-primary hover:text-primary-hover">View all</Link>
          </div>
          <ul className="divide-y divide-border">
            {employerRecentApplications.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                <Avatar className="size-9">
                  <AvatarFallback className="bg-muted text-xs font-semibold text-ink">{initials(a.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{a.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{a.job} · {a.applied}</p>
                </div>
                <StatusPill status={a.status} label={a.label} />
              </li>
            ))}
          </ul>
        </section>

        {/* Plan */}
        <section className="h-fit rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Current plan</p>
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-ink">{currentEmployer.plan}</span>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-foreground">Candidate contacts</span>
              <span className="nums font-semibold text-ink">{currentEmployer.contacts_used} / {currentEmployer.contacts_limit}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-featured" style={{ width: `${(currentEmployer.contacts_used / currentEmployer.contacts_limit) * 100}%` }} />
            </div>
          </div>
          <div className="mt-5 rounded-lg bg-primary/5 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Zap className="size-4 text-primary" aria-hidden />Unlock unlimited candidate contacts</p>
            <ul className="mt-2 space-y-1 text-sm text-foreground">
              {["Contact every match", "Priority AI ranking", "Featured job posts"].map((f) => (
                <li key={f} className="flex items-center gap-2"><Check className="size-4 text-primary" aria-hidden />{f}</li>
              ))}
            </ul>
            <Button asChild variant="outline" className="mt-4 w-full">
              <Link to="/employer/billing">Upgrade plan</Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

function MatchCandidate({ c, shortlisted, onShortlist, onContact }: { c: MatchedCandidate; shortlisted: boolean; onShortlist: () => void; onContact: () => void }) {
  return (
    <div className="flex min-w-0 flex-col rounded-lg border border-border p-4 transition-shadow hover:shadow-md">
      <div className="flex items-start gap-3">
        <Avatar className="size-10">
          <AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">{initials(c.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{displayName(c.name, detailsLocked)}</p>
          <p className="truncate text-xs text-muted-foreground">{c.current_title}</p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground"><MapPin className="size-3.5" aria-hidden />{c.location}</p>
        </div>
      </div>
      <div className="mt-3"><MatchBadge tier={c.tier} reasons={c.reasons} /></div>
      <p className="mt-2 text-xs text-muted-foreground">{c.reasons.join(" · ")}</p>
      <div className="mt-4 flex gap-2">
        <Button size="sm" variant="outline" className="flex-1" onClick={onContact}>
          <MessageSquare className="size-4" aria-hidden />Contact
        </Button>
        <Button size="sm" variant="ghost" className={cn("flex-1", shortlisted && "text-featured")} aria-pressed={shortlisted} onClick={onShortlist}>
          <Star className={cn("size-4", shortlisted && "fill-current")} aria-hidden />{shortlisted ? "Shortlisted" : "Shortlist"}
        </Button>
      </div>
    </div>
  );
}
