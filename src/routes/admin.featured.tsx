import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { AdminStatus, AdminTable } from "@/components/jobsanytime/AdminTable";
import { pageHead } from "@/lib/seo";
import { adminFeatured } from "@/mocks";

export const Route = createFileRoute("/admin/featured")({
  head: () => pageHead("Admin · Featured jobs", "Boosted jobs and how they perform."),
  component: Page,
});

const statuses = ["active", "pending", "flagged", "blocked"];
const uniq = (a: string[]) => Array.from(new Set(a)).sort();

function Page() {
  return (
    <div className="space-y-4">
      <PageHeader title="Featured jobs" description={`${adminFeatured.length} total · Boosted jobs and how they perform.`} />
      <AdminTable
        noun="featured job"
        rows={adminFeatured}
        searchText={(r) => `${r.title} ${r.company}`}
        title={(r) => r.title}
        subtitle={(r) => r.company}
        filters={[
          { key: "b", label: "Boost", options: ["14 days", "30 days"], get: (r) => r.boost },
          { key: "st", label: "Status", options: statuses, get: (r) => r.status },
        ]}
        columns={[
          { key: "t", label: "Job", render: (r) => <div><p className="font-medium text-ink">{r.title}</p><p className="text-xs text-muted-foreground">{r.company}</p></div> },
          { key: "b", label: "Boost", render: (r) => r.boost },
          { key: "st2", label: "Started", className: "nums", render: (r) => r.started },
          { key: "e", label: "Ends", className: "nums", render: (r) => r.ends },
          { key: "c", label: "Clicks", className: "nums text-right", render: (r) => r.clicks },
          { key: "s", label: "Status", render: (r) => <AdminStatus s={r.status} /> },
        ]}
        detail={(r) => [["Company", r.company], ["Boost", r.boost], ["Started", r.started], ["Ends", r.ends], ["Clicks", r.clicks]]}
      />
    </div>
  );
}
