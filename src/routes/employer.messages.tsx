import { createFileRoute } from "@tanstack/react-router";
import { MessagesInbox } from "@/components/jobsanytime/MessagesInbox";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { pageHead } from "@/lib/seo";
import { employerConversations } from "@/mocks";

export const Route = createFileRoute("/employer/messages")({
  head: () => pageHead("Messages", "Talk with candidates about your open jobs."),
  component: EmployerMessages,
});

function EmployerMessages() {
  return (
    <MessagesInbox
      initial={employerConversations.map((c) => ({
        id: c.id,
        name: c.candidate_name,
        subtitle: c.job_title,
        detail: `Candidate · ${c.job_title}`,
        avatar: (
          <Avatar className="size-10 shrink-0">
            <AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">
              {c.candidate_name.split(" ").map((p) => p[0]).join("")}
            </AvatarFallback>
          </Avatar>
        ),
        unread: c.unread,
        last_time: c.last_time,
        messages: c.messages.map((m) => ({ id: m.id, mine: m.from === "me", body: m.body, time: m.time })),
      }))}
    />
  );
}
