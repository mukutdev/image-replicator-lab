import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { AdminStatus, AdminTable } from "@/components/jobsanytime/AdminTable";
import { pageHead } from "@/lib/seo";
import { adminCandidates } from "@/mocks";

export const Route = createFileRoute("/admin/candidates")({
  head: () => pageHead("Admin · Candidates", "Every job seeker on the platform."),
  component: Page,
});

const statuses = ["active", "pending", "flagged", "blocked"];
const uniq = (a: string[]) => Array.from(new Set(a)).sort();

function Page() {
  return (
    <div className="space-y-4">
      <PageHeader title="Candidates" description={`${adminCandidates.length} total · Every job seeker on the platform.`} />
      <AdminTable
        noun="candidate"
        rows={adminCandidates}
        searchText={(r) => `${r.name} ${r.email}`}
        title={(r) => r.name}
        subtitle={(r) => r.email}
        filters={[
          { key: "loc", label: "Location", options: uniq(adminCandidates.map((r) => r.location)), get: (r) => r.location },
          { key: "cat", label: "Category", options: uniq(adminCandidates.map((r) => r.category)), get: (r) => r.category },
          { key: "st", label: "Status", options: statuses, get: (r) => r.status },
        ]}
        columns={[
          { key: "n", label: "Candidate", render: (r) => <div><p className="font-medium text-ink">{r.name}</p><p className="text-xs text-muted-foreground">{r.email}</p></div> },
          { key: "l", label: "Location", render: (r) => r.location },
          { key: "c", label: "Category", render: (r) => r.category },
          { key: "a", label: "Apps", className: "nums text-right", render: (r) => r.applications },
          { key: "w", label: "WhatsApp", render: (r) => (r.whatsapp ? "On" : "—") },
          { key: "j", label: "Joined", className: "nums", render: (r) => r.joined },
          { key: "s", label: "Status", render: (r) => <AdminStatus s={r.status} /> },
        ]}
        detail={(r) => [["Location", r.location], ["Category", r.category], ["Applications", r.applications], ["WhatsApp alerts", r.whatsapp ? "On" : "Off"], ["Joined", r.joined]]}
      />
    </div>
  );
}
