import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/jobsanytime";
import { PoolCandidateCard } from "@/components/jobsanytime/PoolCandidateCard";
import { CandidateProfileSheet } from "@/components/jobsanytime/CandidateProfileSheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { byTier, detailsLocked } from "@/lib/employer-contact";
import { pageHead } from "@/lib/seo";
import { candidatePool, employerJobMatches, type MatchTier, type PoolCandidate } from "@/mocks";

export const Route = createFileRoute("/employer/matches")({
  head: () => pageHead("AI candidate matches", "Candidates ranked by fit for each of your jobs."),
  component: MatchesPage,
});

const tiers: { value: MatchTier | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "strong", label: "Strong" },
  { value: "good", label: "Good" },
  { value: "potential", label: "Potential" },
];

function MatchesPage() {
  const [jobId, setJobId] = useState(employerJobMatches[0]!.job_id);
  const [tier, setTier] = useState<MatchTier | "all">("all");
  const [open, setOpen] = useState<PoolCandidate | null>(null);
  const job = employerJobMatches.find((j) => j.job_id === jobId)!;
  const forJob = candidatePool.filter((c) => c.job_id === jobId).sort(byTier);
  const list = forJob.filter((c) => tier === "all" || c.tier === tier);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="AI candidate matches" description="Pick a job to see who fits best, grouped by match tier." />

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <Select value={jobId} onValueChange={(v) => { setJobId(v); setTier("all"); }}>
          <SelectTrigger className="h-10 w-full sm:w-80" aria-label="Job">
            <SelectValue>{job.title}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {employerJobMatches.map((j) => <SelectItem key={j.job_id} value={j.job_id}>{j.title}</SelectItem>)}
          </SelectContent>
        </Select>
        <p className="nums text-sm text-muted-foreground">
          <span className="font-semibold text-ink">{job.total}</span> match · <span className="font-semibold text-match-strong-foreground">{job.strong} strong</span> · {job.active} actively looking
        </p>
      </div>

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-border">
        {tiers.map((t) => {
          const count = t.value === "all" ? forJob.length : forJob.filter((c) => c.tier === t.value).length;
          const active = tier === t.value;
          return (
            <button key={t.value} role="tab" aria-selected={active} onClick={() => setTier(t.value)}
              className={cn("-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium", active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-ink")}>
              {t.label}<span className="nums rounded-full bg-muted px-2 text-xs text-muted-foreground">{count}</span>
            </button>
          );
        })}
      </div>

      {list.length ? (
        <div className="space-y-3">
          {list.map((c, i) => <PoolCandidateCard key={c.id} c={c} rank={i + 1} onOpen={() => setOpen(c)} locked={detailsLocked} />)}
        </div>
      ) : (
        <EmptyState icon={Sparkles} title="No candidates in this tier yet" description="New matches appear as candidates join." />
      )}
      <p className="text-center text-xs text-muted-foreground">Showing top matches. Full lists load in a later step.</p>

      <CandidateProfileSheet c={open} onClose={() => setOpen(null)} locked={detailsLocked} />
    </div>
  );
}
