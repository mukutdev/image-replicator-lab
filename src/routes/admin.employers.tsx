import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { AdminStatus, AdminTable } from "@/components/jobsanytime/AdminTable";
import { pageHead } from "@/lib/seo";
import { adminEmployers } from "@/mocks";

export const Route = createFileRoute("/admin/employers")({
  head: () => pageHead("Admin · Employers", "Every company hiring on the platform."),
  component: Page,
});

const statuses = ["active", "pending", "flagged", "blocked"];
const uniq = (a: string[]) => Array.from(new Set(a)).sort();

function Page() {
  return (
    <div className="space-y-4">
      <PageHeader title="Employers" description={`${adminEmployers.length} total · Every company hiring on the platform.`} />
      <AdminTable
        noun="employer"
        rows={adminEmployers}
        searchText={(r) => `${r.name} ${r.contact}`}
        title={(r) => r.name}
        subtitle={(r) => `Contact: ${r.contact}`}
        filters={[
          { key: "plan", label: "Plan", options: ["Basic", "Pro", "Recruit"], get: (r) => r.plan },
          { key: "loc", label: "Location", options: uniq(adminEmployers.map((r) => r.location)), get: (r) => r.location },
          { key: "st", label: "Status", options: statuses, get: (r) => r.status },
        ]}
        columns={[
          { key: "n", label: "Employer", render: (r) => <div><p className="font-medium text-ink">{r.name}{r.verified ? <span className="ml-1 text-primary">✓</span> : null}</p><p className="text-xs text-muted-foreground">{r.contact}</p></div> },
          { key: "l", label: "Location", render: (r) => r.location },
          { key: "p", label: "Plan", render: (r) => r.plan },
          { key: "j", label: "Jobs", className: "nums text-right", render: (r) => r.jobs },
          { key: "d", label: "Joined", className: "nums", render: (r) => r.joined },
          { key: "s", label: "Status", render: (r) => <AdminStatus s={r.status} /> },
        ]}
        detail={(r) => [["Contact", r.contact], ["Location", r.location], ["Plan", r.plan], ["Open jobs", r.jobs], ["Verified", r.verified ? "Yes" : "No"], ["Joined", r.joined]]}
      />
    </div>
  );
}
