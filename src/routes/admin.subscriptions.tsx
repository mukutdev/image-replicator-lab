import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { AdminStatus, AdminTable } from "@/components/jobsanytime/AdminTable";
import { pageHead } from "@/lib/seo";
import { adminSubscriptions } from "@/mocks";

export const Route = createFileRoute("/admin/subscriptions")({
  head: () => pageHead("Admin · Subscriptions", "Employer plans and renewals."),
  component: Page,
});

const statuses = ["active", "pending", "flagged", "blocked"];
const uniq = (a: string[]) => Array.from(new Set(a)).sort();

function Page() {
  return (
    <div className="space-y-4">
      <PageHeader title="Subscriptions" description={`${adminSubscriptions.length} total · Employer plans and renewals.`} />
      <AdminTable
        noun="subscription"
        rows={adminSubscriptions}
        searchText={(r) => r.employer}
        title={(r) => r.employer}
        subtitle={(r) => `${r.plan} · ${r.interval}`}
        filters={[
          { key: "plan", label: "Plan", options: ["Basic", "Pro", "Recruit"], get: (r) => r.plan },
          { key: "int", label: "Billing", options: ["Monthly", "Yearly"], get: (r) => r.interval },
          { key: "st", label: "Status", options: statuses, get: (r) => r.status },
        ]}
        columns={[
          { key: "e", label: "Employer", render: (r) => <span className="font-medium text-ink">{r.employer}</span> },
          { key: "p", label: "Plan", render: (r) => r.plan },
          { key: "a", label: "Amount", className: "nums text-right", render: (r) => `$${r.amount}` },
          { key: "i", label: "Billing", render: (r) => r.interval },
          { key: "r", label: "Renews", className: "nums", render: (r) => r.renews },
          { key: "s", label: "Status", render: (r) => <AdminStatus s={r.status} /> },
        ]}
        detail={(r) => [["Plan", r.plan], ["Amount", `$${r.amount} / ${r.interval === "Yearly" ? "mo, billed yearly" : "mo"}`], ["Renews", r.renews]]}
      />
    </div>
  );
}
