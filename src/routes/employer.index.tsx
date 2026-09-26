import { createFileRoute } from "@tanstack/react-router";
import { Briefcase, Sparkles, Users } from "lucide-react";
import { PageHeader, StatTile } from "@/components/jobsanytime";
import { applications, jobMatches, jobs } from "@/mocks";

export const Route = createFileRoute("/employer/")({
  head: () => ({
    meta: [
      { title: "Employer overview — JobsAnytime" },
      { name: "description", content: "Your open roles, matched candidates and pipeline activity." },
      { property: "og:title", content: "Employer overview — JobsAnytime" },
      { property: "og:description", content: "Track hiring activity across your roles." },
    ],
  }),
  component: EmployerOverview,
});

function EmployerOverview() {
  return (
    <div className="space-y-6">
      <PageHeader title="Hiring overview" description="A snapshot of your pipeline this week." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Active jobs" value={jobs.length} icon={Briefcase} />
        <StatTile label="Candidate matches" value={jobMatches.length} icon={Sparkles} />
        <StatTile label="Applications" value={applications.length} icon={Users} />
      </div>
      <p className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        Full overview content arrives in the next step.
      </p>
    </div>
  );
}
