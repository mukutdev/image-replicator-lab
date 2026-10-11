import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { AdminStatus, AdminTable } from "@/components/jobsanytime/AdminTable";
import { useMemberActions } from "@/components/jobsanytime/useModeration";
import { pageHead } from "@/lib/seo";
import { adminEmployers } from "@/mocks";
import { PLAN_LIMITS } from "@/lib/plans-config";

type Lim = keyof typeof PLAN_LIMITS;
/** Mock usage this month, deterministic per row. */
function usage(r: { plan: string }, i: number) {
  const l = PLAN_LIMITS[(r.plan in PLAN_LIMITS ? r.plan : "Basic") as Lim];
  const f = (n: number, k: number) => Math.min(n, Math.round((n * ((i * k) % 11)) / 10));
  return [["Postings", f(l.postings, 3), l.postings], ["Profile views", f(l.profileViews, 7), l.profileViews], ["Contacts", f(l.contacts, 5), l.contacts], ["Seats", Math.max(1, f(l.seats, 4)), l.seats]] as const;
}
function Usage({ u }: { u: ReturnType<typeof usage> }) {
  return <div className="grid min-w-[180px] grid-cols-2 gap-x-3 gap-y-0.5 text-xs">{u.map(([k, a, b]) => <span key={k} className={a >= b ? "font-semibold text-destructive" : "text-muted-foreground"}>{k} <span className="nums">{a}/{b}</span></span>)}</div>;
}

export const Route = createFileRoute("/admin/employers")({
  head: () => pageHead("Admin · Employers", "Every company hiring on the platform."),
  component: Page,
});

const statuses = ["active", "suspended", "deleted"];
const label = (s: string) => (s === "deleted" ? s : s === "suspended" || s === "blocked" ? "suspended" : "active");
const uniq = (a: string[]) => Array.from(new Set(a)).sort();

function Page() {
  const { actions, dialog } = useMemberActions<(typeof adminEmployers)[number]>((r) => r.name);
  return (
    <div className="space-y-4">
      {dialog}
      <PageHeader title="Employers" description={`${adminEmployers.length} total · Every company hiring on the platform.`} />
      <AdminTable
        noun="employer"
        actions={actions}
        rows={adminEmployers}
        searchText={(r) => `${r.name} ${r.contact}`}
        title={(r) => r.name}
        subtitle={(r) => `Contact: ${r.contact}`}
        filters={[
          { key: "plan", label: "Plan", options: ["Basic", "Pro", "Recruit"], get: (r) => r.plan },
          { key: "loc", label: "Location", options: uniq(adminEmployers.map((r) => r.location)), get: (r) => r.location },
          { key: "st", label: "Status", options: statuses, get: (r) => label(r.status) },
        ]}
        columns={[
          { key: "n", label: "Employer", render: (r) => <div><p className="font-medium text-ink">{r.name}{r.verified ? <span className="ml-1 text-primary">✓</span> : null}</p><p className="text-xs text-muted-foreground">{r.contact}</p></div> },
          { key: "l", label: "Location", render: (r) => r.location },
          { key: "p", label: "Plan", render: (r) => r.plan },
          { key: "j", label: "Jobs", className: "nums text-right", render: (r) => r.jobs },
          { key: "u", label: "Usage this month", render: (r) => <Usage u={usage(r, adminEmployers.indexOf(r))} /> },
          { key: "d", label: "Joined", className: "nums", render: (r) => r.joined },
          { key: "s", label: "Status", render: (r) => <AdminStatus s={label(r.status)} /> },
        ]}
        detail={(r) => [["Contact", r.contact], ["Location", r.location], ["Plan", r.plan], ["Open jobs", r.jobs], ["Verified", r.verified ? "Yes" : "No"], ["Joined", r.joined], ["Usage this month", <Usage key="u" u={usage(r, adminEmployers.indexOf(r))} />]]}
      />
    </div>
  );
}
