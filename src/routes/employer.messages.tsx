import { createFileRoute } from "@tanstack/react-router";
import { MessageSquare } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/jobsanytime";
import { candidateById, conversations } from "@/mocks";

export const Route = createFileRoute("/employer/messages")({
  head: () => ({
    meta: [
      { title: "Messages — JobsAnytime for employers" },
      { name: "description", content: "Conversations with candidates in your hiring pipeline." },
      { property: "og:title", content: "Messages — JobsAnytime for employers" },
      { property: "og:description", content: "Keep candidate conversations in one place." },
    ],
  }),
  component: EmployerMessages,
});

function EmployerMessages() {
  return (
    <div className="space-y-6">
      <PageHeader title="Messages" description="Candidate conversations tied to your job posts." />
      {conversations.length ? (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {conversations.map((conv) => (
            <li key={conv.id} className="flex items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">
                  {candidateById(conv.candidate_id)?.full_name}
                </p>
                <p className="truncate text-sm text-muted-foreground">{conv.subject}</p>
              </div>
              {conv.unread_count > 0 ? (
                <span className="nums rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                  {conv.unread_count}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={MessageSquare} title="No messages yet" />
      )}
    </div>
  );
}
