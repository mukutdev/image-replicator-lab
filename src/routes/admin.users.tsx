import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { candidates } from "@/mocks";

export const Route = createFileRoute("/admin/users")({
  head: () => ({
    meta: [
      { title: "Users — JobsAnytime admin" },
      { name: "description", content: "Candidate accounts registered on the platform." },
      { property: "og:title", content: "Users — JobsAnytime admin" },
      { property: "og:description", content: "Review candidate accounts and activity." },
    ],
  }),
  component: AdminUsers,
});

function AdminUsers() {
  return (
    <div className="space-y-6">
      <PageHeader title="Users" description={`${candidates.length} candidate accounts.`} />
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {candidates.map((candidate) => (
          <li key={candidate.id} className="flex items-center justify-between gap-4 p-4">
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{candidate.full_name}</p>
              <p className="truncate text-sm text-muted-foreground">{candidate.headline}</p>
            </div>
            <p className="shrink-0 text-sm text-muted-foreground">{candidate.city}, {candidate.state}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
