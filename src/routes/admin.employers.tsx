import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { AdminStatus, AdminTable } from "@/components/jobsanytime/AdminTable";
import { useMemberActions } from "@/components/jobsanytime/useModeration";
import { pageHead } from "@/lib/seo";
import { adminEmployers } from "@/mocks";
import { SEATS } from "@/config/plans";

/** Mock usage this month, deterministic per row. */
function usage(r: { plan: string }, i: number) {
  const daily = r.plan === "Recruiter plan" ? 2 : r.plan === "Single Job Daily" ? 1 : 0;
  const seats = daily === 2 ? SEATS.recruiter : daily === 1 ? SEATS.single_daily : SEATS.pack;
  const f = (n: number, k: number) => Math.min(n, Math.round((n * ((i * k) % 11)) / 10));
  const posts = daily ? daily * 30 : 5;
  return [[daily ? "Posts" : "Credits used", f(posts, 3), posts], ["Contacts", daily ? f(200, 5) : 0, daily ? 200 : 0], ["Seats", Math.max(1, f(seats, 4)), seats]] as const;
}
function Usage({ u }: { u: ReturnType<typeof usage> }) {
  return <div className="grid min-w-[180px] grid-cols-2 gap-x-3 gap-y-0.5 text-xs">{u.map(([k, a, b]) => <span key={k} className={b > 0 && a >= b ? "font-semibold text-destructive" : "text-muted-foreground"}>{k} <span className="nums">{a}/{b}</span></span>)}</div>;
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
          { key: "plan", label: "Plan", options: ["Job packs", "Single Job Daily", "Recruiter plan"], get: (r) => r.plan },
          { key: "type", label: "Type", options: ["Company", "Agency"], get: (r) => (r.agency ? "Agency" : "Company") },
          { key: "loc", label: "Location", options: uniq(adminEmployers.map((r) => r.location)), get: (r) => r.location },
          { key: "st", label: "Status", options: statuses, get: (r) => label(r.status) },
        ]}
        columns={[
          { key: "n", label: "Employer", render: (r) => <div><p className="font-medium text-ink">{r.name}{r.verified ? <span className="ml-1 text-primary">✓</span> : null}</p><p className="text-xs text-muted-foreground">{r.contact}</p></div> },
          { key: "l", label: "Location", render: (r) => r.location },
          { key: "p", label: "Plan", render: (r) => <div><p>{r.plan}</p><p className="text-xs text-muted-foreground">{r.agency ? "Agency" : "Company"}</p></div> },
          { key: "j", label: "Jobs", className: "nums text-right", render: (r) => r.jobs },
          { key: "u", label: "Usage this month", render: (r) => <Usage u={usage(r, adminEmployers.indexOf(r))} /> },
          { key: "d", label: "Joined", className: "nums", render: (r) => r.joined },
          { key: "s", label: "Status", render: (r) => <AdminStatus s={label(r.status)} /> },
        ]}
        detail={(r) => [["Contact", r.contact], ["Location", r.location], ["Plan", r.plan], ["Type", r.agency ? "Recruiting agency" : "Company"], ["Open jobs", r.jobs], ["Verified", r.verified ? "Yes" : "No"], ["Joined", r.joined], ["Usage this month", <Usage key="u" u={usage(r, adminEmployers.indexOf(r))} />]]}
      />
    </div>
  );
}
