import { createFileRoute } from "@tanstack/react-router";
import { CandidateCard, PageHeader } from "@/components/jobsanytime";
import { candidateById } from "@/mocks";

export const Route = createFileRoute("/candidate/profile")({
  head: () => ({
    meta: [
      { title: "My profile — JobsAnytime" },
      { name: "description", content: "The profile employers see when you are matched to a role." },
      { property: "og:title", content: "My profile — JobsAnytime" },
      { property: "og:description", content: "Keep your skills and preferences current." },
    ],
  }),
  component: CandidateProfile,
});

function CandidateProfile() {
  const candidate = candidateById("cand_01");

  return (
    <div className="space-y-6">
      <PageHeader title="My profile" description="This is how employers see you in match results." />
      {candidate ? <CandidateCard candidate={candidate} className="max-w-2xl" /> : null}
      <p className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        Profile editing arrives in the next step.
      </p>
    </div>
  );
}
