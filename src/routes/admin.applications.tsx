import { CandidateAvatar, CandidateAvatars } from "@/components/jobsanytime/CandidateAvatar";
import { useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/jobsanytime";
import { SampleTag } from "@/components/jobsanytime/SampleTag";
import { DataList, FilterSelect, fmtDate, Pager, SearchBox } from "@/components/admin/AdminKit";
import { useDebounced } from "@/components/jobsanytime/HelpSuggestions";
import { listApplicationsForAdmin } from "@/lib/db/admin";
import type { ApplicationStatus } from "@/lib/db/types";
import { APPLICATION_STATUS_LABEL } from "@/lib/employer-jobs";
import { pageHead } from "@/lib/seo";
import { AdminResume } from "@/components/admin/AdminResume";

export const Route = createFileRoute("/admin/applications")({
  head: () => pageHead("Admin · Applications", "Every application across the platform."),
  component: Page,
});

function Page() {
  const { session } = Route.useRouteContext();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const q = useDebounced(search, 350).trim();
  const list = useQuery({ queryKey: ["admin", "applications", session.userId, status, page, q], queryFn: () => listApplicationsForAdmin({ status, page, q }) });
  const opts = (Object.keys(APPLICATION_STATUS_LABEL) as ApplicationStatus[]).map((s) => [s, APPLICATION_STATUS_LABEL[s]] as [string, string]);
  return (
    <CandidateAvatars ids={(list.data?.rows ?? []).map(a => a.candidate_id)}>
    <PageContainer size="default" className="space-y-4">
      <PageHeader title="Applications" description={`${list.data ? list.data.total : "…"} total`} />
      <div className="flex flex-wrap items-end gap-3"><SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Name, email, job or company" /><div data-tour="admin-app-status"><FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={opts} /></div></div>
      <DataList
        rows={list.data?.rows ?? []} rowKey={(a) => a.id} loading={list.isLoading} error={list.error} empty="No applications yet."
        cols={[
          { label: "Job", render: (a) => a.job ? <span className="font-medium text-ink"><Link data-tour="admin-app-job" to="/jobs/$slug" params={{ slug: a.job.slug }} className="hover:text-primary">{a.job.title}</Link><SampleTag isDemo={a.job.is_demo} className="ml-1.5 align-middle" /></span> : "—" },
          { label: "Company", render: (a) => a.job?.company?.name ?? "—" },
          { label: "Job seeker", render: (a) => <div className="space-y-1.5"><CandidateAvatar userId={a.candidate_id} name={a.candidate?.full_name} /><p className="text-ink">{a.candidate?.full_name || "No name yet"}</p><p className="text-xs text-muted-foreground break-all">{a.candidate?.email}</p><AdminResume path={a.resume_path} fileName={a.resume_file_name} name={a.candidate?.full_name || "No name yet"} email={a.candidate?.email ?? null} jobTitle={a.job?.title ?? null} /></div> },
          { label: "Status", render: (a) => <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-ink">{APPLICATION_STATUS_LABEL[a.status]}</span> },
          { label: "Applied", className: "nums", render: (a) => fmtDate(a.created_at) },
        ]}
      />
      <Pager page={page} total={list.data?.total ?? 0} onPage={setPage} />
    </PageContainer>
    </CandidateAvatars>
  );
}
