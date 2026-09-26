import { createFileRoute } from "@tanstack/react-router";
import { Briefcase, Building2, Users } from "lucide-react";
import { PageHeader, StatTile } from "@/components/jobsanytime";
import { candidates, companies, jobs } from "@/mocks";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Admin overview — JobsAnytime" },
      { name: "description", content: "Platform-wide activity across jobs, companies and users." },
      { property: "og:title", content: "Admin overview — JobsAnytime" },
      { property: "og:description", content: "Monitor marketplace health at a glance." },
    ],
  }),
  component: AdminOverview,
});

function AdminOverview() {
  return (
    <div className="space-y-6">
      <PageHeader title="Platform overview" description="Marketplace activity across the tristate area." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Jobs" value={jobs.length} icon={Briefcase} />
        <StatTile label="Companies" value={companies.length} icon={Building2} />
        <StatTile label="Candidates" value={candidates.length} icon={Users} />
      </div>
      <p className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        Moderation tools arrive in the next step.
      </p>
    </div>
  );
}
