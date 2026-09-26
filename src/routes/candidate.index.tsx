import { createFileRoute } from "@tanstack/react-router";
import { FileText, MessageSquare, Sparkles } from "lucide-react";
import { PageHeader, StatTile } from "@/components/jobsanytime";
import { applicationsForCandidate, conversations, matchesForCandidate } from "@/mocks";

export const Route = createFileRoute("/candidate/")({
  head: () => ({
    meta: [
      { title: "Candidate overview — JobsAnytime" },
      { name: "description", content: "Your matches, applications and messages at a glance." },
      { property: "og:title", content: "Candidate overview — JobsAnytime" },
      { property: "og:description", content: "Track your job search in one place." },
    ],
  }),
  component: CandidateOverview,
});

function CandidateOverview() {
  const matches = matchesForCandidate("cand_01");
  const apps = applicationsForCandidate("cand_01");

  return (
    <div className="space-y-6">
      <PageHeader title="Welcome back, Shira" description="Here's where your search stands today." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="New matches" value={matches.length} icon={Sparkles} />
        <StatTile label="Active applications" value={apps.length} icon={FileText} />
        <StatTile label="Unread messages" value={conversations[0]?.unread_count ?? 0} icon={MessageSquare} />
      </div>
      <p className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        Full overview content arrives in the next step.
      </p>
    </div>
  );
}
