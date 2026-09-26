import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { AdminStatus, AdminTable } from "@/components/jobsanytime/AdminTable";
import { pageHead } from "@/lib/seo";
import { adminApplications } from "@/mocks";

export const Route = createFileRoute("/admin/applications")({
  head: () => pageHead("Admin · Applications", "Every application sent through JobsAnytime."),
  component: Page,
});

const statuses = ["active", "pending", "flagged", "blocked"];
const uniq = (a: string[]) => Array.from(new Set(a)).sort();

function Page() {
  return (
    <div className="space-y-4">
      <PageHeader title="Applications" description={`${adminApplications.length} total · Every application sent through JobsAnytime.`} />
      <AdminTable
        noun="application"
        rows={adminApplications}
        searchText={(r) => `${r.candidate} ${r.job} ${r.company}`}
        title={(r) => `${r.candidate} → ${r.job}`}
        subtitle={(r) => r.company}
        filters={[
          { key: "stage", label: "Stage", options: ["Sent", "Viewed", "Shortlisted", "Interview", "Hired", "Not selected"], get: (r) => r.stage },
          { key: "st", label: "Status", options: statuses, get: (r) => r.status },
        ]}
        columns={[
          { key: "c", label: "Candidate", render: (r) => <span className="font-medium text-ink">{r.candidate}</span> },
          { key: "j", label: "Job", render: (r) => <div><p className="text-ink">{r.job}</p><p className="text-xs text-muted-foreground">{r.company}</p></div> },
          { key: "g", label: "Stage", render: (r) => r.stage },
          { key: "d", label: "Applied", className: "nums", render: (r) => r.applied },
          { key: "s", label: "Status", render: (r) => <AdminStatus s={r.status} /> },
        ]}
        detail={(r) => [["Candidate", r.candidate], ["Job", r.job], ["Company", r.company], ["Stage", r.stage], ["Applied", r.applied]]}
      />
    </div>
  );
}
