import { createFileRoute } from "@tanstack/react-router";
import { JobCard, PageHeader } from "@/components/jobsanytime";
import { jobById, matchesForCandidate } from "@/mocks";

export const Route = createFileRoute("/candidate/matches")({
  head: () => ({
    meta: [
      { title: "My matches — JobsAnytime" },
      { name: "description", content: "Roles matched to your experience, with the reasons why." },
      { property: "og:title", content: "My matches — JobsAnytime" },
      { property: "og:description", content: "See why each role was matched to you." },
    ],
  }),
  component: CandidateMatches,
});

function CandidateMatches() {
  const matches = matchesForCandidate("cand_01");

  return (
    <div className="space-y-6">
      <PageHeader title="My matches" description="Ranked by how closely each role fits your profile." />
      <div className="grid gap-4 xl:grid-cols-2">
        {matches.map((match) => {
          const job = jobById(match.job_id);
          return job ? <JobCard key={match.id} job={job} match={match} /> : null;
        })}
      </div>
    </div>
  );
}
