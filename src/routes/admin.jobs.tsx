import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { AdminStatus, AdminTable } from "@/components/jobsanytime/AdminTable";
import { useJobActions } from "@/components/jobsanytime/useModeration";
import { pageHead } from "@/lib/seo";
import { adminJobs } from "@/mocks";

export const Route = createFileRoute("/admin/jobs")({
  head: () => pageHead("Admin · Jobs", "Every job post across Jewish communities nationwide."),
  component: Page,
});

const statuses = ["active", "pending", "flagged", "removed"];
const uniq = (a: string[]) => Array.from(new Set(a)).sort();

function Page() {
  const { actions, dialog } = useJobActions<(typeof adminJobs)[number]>();
  return (
    <div className="space-y-4">
      {dialog}
      <PageHeader title="Jobs" description={`${adminJobs.length} total · Every job post across Jewish communities nationwide.`} />
      <AdminTable
        noun="job"
        actions={actions}
        rows={adminJobs}
        searchText={(r) => `${r.title} ${r.company}`}
        title={(r) => r.title}
        subtitle={(r) => r.company}
        filters={[
          { key: "cat", label: "Category", options: uniq(adminJobs.map((r) => r.category)), get: (r) => r.category },
          { key: "loc", label: "Location", options: uniq(adminJobs.map((r) => r.location)), get: (r) => r.location },
          { key: "pa", label: "Approval", options: ["Pending approval"], get: (r) => (r.status === "pending" ? "Pending approval" : "") },
          { key: "st", label: "Status", options: statuses, get: (r) => r.status },
        ]}
        columns={[
          { key: "t", label: "Job", render: (r) => <div><p className="font-medium text-ink">{r.title}{r.featured ? <span className="ml-1.5 rounded-full bg-featured/20 px-1.5 text-[10px] font-semibold text-ink">Featured</span> : null}</p><p className="text-xs text-muted-foreground">{r.company}</p></div> },
          { key: "l", label: "Location", render: (r) => r.location },
          { key: "c", label: "Category", render: (r) => r.category },
          { key: "a", label: "Apps", className: "nums text-right", render: (r) => r.applications },
          { key: "p", label: "Posted", className: "nums", render: (r) => r.posted },
          { key: "s", label: "Status", render: (r) => <AdminStatus s={r.status} /> },
        ]}
        detail={(r) => [["Company", r.company], ["Location", r.location], ["Category", r.category], ["Applications", r.applications], ["Featured", r.featured ? "Yes" : "No"], ["Posted", r.posted]]}
      />
    </div>
  );
}
