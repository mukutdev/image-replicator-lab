import { createFileRoute } from "@tanstack/react-router";
import { CompanyLogo } from "@/components/jobsanytime";
import { MessagesInbox } from "@/components/jobsanytime/MessagesInbox";
import { pageHead } from "@/lib/seo";
import { candidateConversations } from "@/mocks";

export const Route = createFileRoute("/candidate/messages")({
  head: () => pageHead("Messages", "Talk with employers about the jobs you applied to."),
  component: MessagesPage,
});

function MessagesPage() {
  return (
    <MessagesInbox
      initial={candidateConversations.map((c) => ({
        id: c.id,
        name: c.company_name,
        subtitle: c.job_title,
        detail: `${c.contact} · ${c.job_title}`,
        avatar: <CompanyLogo id={c.company_id} size="sm" />,
        unread: c.unread,
        last_time: c.last_time,
        messages: c.messages.map((m) => ({ id: m.id, mine: m.from === "me", body: m.body, time: m.time })),
      }))}
    />
  );
}
