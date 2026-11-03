import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/jobsanytime";
import { DataList, fmtDateTime } from "@/components/admin/AdminKit";
import { flaggedMessagesQuery } from "@/lib/messaging";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/messages")({
  head: () => pageHead("Admin · Message moderation", "Messages flagged for possibly sensitive content."),
  component: Page,
});

function Page() {
  const { session } = Route.useRouteContext();
  const list = useQuery(flaggedMessagesQuery(session.userId));
  return (
    <div className="space-y-4">
      <PageHeader title="Flagged messages" description="Messages that may contain sensitive information, newest first." />
      <DataList
        rows={list.data ?? []}
        rowKey={(r) => r.message_id}
        loading={list.isLoading}
        error={list.error}
        empty="No flagged messages."
        cols={[
          { label: "When", className: "nums whitespace-nowrap", render: (r) => fmtDateTime(r.created_at) },
          {
            label: "Reason",
            render: (r) => (
              <span className="inline-flex whitespace-nowrap rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                {r.flag_reason || "Sensitive info"}
              </span>
            ),
          },
          { label: "Company", render: (r) => r.company_name || "—" },
          { label: "Job seeker", render: (r) => r.candidate_email || "—" },
          { label: "Sent by", render: (r) => <span className="whitespace-nowrap">{r.sender_side === "employer" ? "Employer" : "Job seeker"}</span> },
          { label: "Message", render: (r) => <span className="whitespace-pre-line text-xs text-muted-foreground">{r.body}</span> },
        ]}
      />
    </div>
  );
}
