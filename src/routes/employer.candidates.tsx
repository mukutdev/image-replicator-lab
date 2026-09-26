import { createFileRoute } from "@tanstack/react-router";
import { CandidateCard, FilterPanel, PageHeader } from "@/components/jobsanytime";
import { candidates, matchesForCandidate } from "@/mocks";

export const Route = createFileRoute("/employer/candidates")({
  head: () => ({
    meta: [
      { title: "Matched candidates — JobsAnytime" },
      { name: "description", content: "Candidates matched to your open roles, with match reasons." },
      { property: "og:title", content: "Matched candidates — JobsAnytime" },
      { property: "og:description", content: "See why each candidate fits the role." },
    ],
  }),
  component: EmployerCandidates,
});

function EmployerCandidates() {
  return (
    <div className="space-y-6">
      <PageHeader title="Candidates" description="Matched to your open roles across NY and NJ." />
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <FilterPanel className="h-fit" />
        <div className="grid gap-4 xl:grid-cols-2">
          {candidates.map((candidate) => (
            <CandidateCard
              key={candidate.id}
              candidate={candidate}
              match={matchesForCandidate(candidate.id)[0]}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
