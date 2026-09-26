import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck } from "lucide-react";
import { PageHeader } from "@/components/jobsanytime";
import { companies, jobsByCompany } from "@/mocks";

export const Route = createFileRoute("/admin/companies")({
  head: () => ({
    meta: [
      { title: "Companies — JobsAnytime admin" },
      { name: "description", content: "Employers registered on JobsAnytime and their verification state." },
      { property: "og:title", content: "Companies — JobsAnytime admin" },
      { property: "og:description", content: "Verify employers and review their postings." },
    ],
  }),
  component: AdminCompanies,
});

function AdminCompanies() {
  return (
    <div className="space-y-6">
      <PageHeader title="Companies" description={`${companies.length} employers registered.`} />
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {companies.map((company) => (
          <li key={company.id} className="flex items-center justify-between gap-4 p-4">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 truncate font-semibold text-ink">
                {company.name}
                {company.verified ? (
                  <BadgeCheck className="size-4 shrink-0 text-primary" aria-hidden />
                ) : null}
              </p>
              <p className="truncate text-sm text-muted-foreground">{company.location}</p>
            </div>
            <p className="nums shrink-0 text-sm text-muted-foreground">
              {jobsByCompany(company.id).length} jobs
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
