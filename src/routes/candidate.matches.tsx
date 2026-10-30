import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { EmptyState, JobCard, PageHeader } from "@/components/jobsanytime";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { candidateMatches, jobById, type MatchTier } from "@/mocks";

export const Route = createFileRoute("/candidate/matches")({
  head: () => pageHead("Your Matches", "Jobs our AI matched to your profile, grouped by how well they fit."),
  component: MatchesPage,
});

const tabs: { value: MatchTier | "all"; label: string }[] = [
  { value: "strong", label: "Strong" },
  { value: "good", label: "Good" },
  { value: "potential", label: "Potential" },
];

function MatchesPage() {
  const [tier, setTier] = useState<MatchTier | "all">("strong");
  const rank = { strong: 0, good: 1, potential: 2 } as const;
  const list = candidateMatches.filter((m) => tier === "all" || m.tier === tier).sort((a, b) => rank[a.tier] - rank[b.tier]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Your Matches" description="Jobs our AI picked for you, grouped by how well they fit your experience, location and salary." />
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-border">
        {tabs.map((t) => {
          const count = t.value === "all" ? candidateMatches.length : candidateMatches.filter((m) => m.tier === t.value).length;
          const active = tier === t.value;
          return (
            <button
              key={t.value}
              role="tab"
              aria-selected={active}
              onClick={() => setTier(t.value)}
              className={cn(
                "-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-ink",
              )}
            >
              {t.label}
              <span className="nums rounded-full bg-muted px-2 text-xs text-muted-foreground">{count}</span>
            </button>
          );
        })}
      </div>
      {list.length ? (
        <div className="space-y-3">
          {list.map((m) => {
            const job = jobById(m.job_id);
            return job ? <JobCard key={m.id} job={job} match={m} /> : null;
          })}
        </div>
      ) : (
        <EmptyState icon={Sparkles} title="No matches in this group yet" description="We'll add jobs here as soon as they fit you." />
      )}
    </div>
  );
}
