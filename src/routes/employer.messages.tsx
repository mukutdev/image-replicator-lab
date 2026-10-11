import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { MessagesInbox, type InboxConversation } from "@/components/jobsanytime/MessagesInbox";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { pageHead } from "@/lib/seo";
import { takeContactDraft } from "@/lib/employer-contact";
import { employerConversations } from "@/mocks";

export const Route = createFileRoute("/employer/messages")({
  head: () => pageHead("Messages", "Talk with candidates about your open jobs."),
  component: EmployerMessages,
});

const statusOptions = ["Contacted", "Interview", "Hired", "Not a fit"];

const avatar = (name: string) => (
  <Avatar className="size-10 shrink-0">
    <AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">
      {name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
    </AvatarFallback>
  </Avatar>
);

function EmployerMessages() {
  const [draft] = useState(() => takeContactDraft());
  const [initial] = useState<InboxConversation[]>(() => {
    const base: InboxConversation[] = employerConversations.map((c) => ({
      id: c.id,
      name: c.candidate_name,
      subtitle: c.job_title,
      detail: `Candidate · ${c.job_title}`,
      avatar: avatar(c.candidate_name),
      unread: c.unread,
      last_time: c.last_time,
      status: "Contacted",
      messages: c.messages.map((m) => ({ id: m.id, mine: m.from === "me", body: m.body, time: m.time })),
    }));
    if (!draft) return base;
    const existing = base.find((c) => c.name === draft.name);
    if (existing) return base;
    return [
      { id: `new_${draft.id}`, name: draft.name, subtitle: draft.job, detail: `Candidate · ${draft.job}`, avatar: avatar(draft.name), unread: 0, last_time: "Now", status: "Contacted", messages: [] },
      ...base,
    ];
  });
  const activeId = draft ? (initial.find((c) => c.name === draft.name)?.id) : undefined;

  return <MessagesInbox initial={initial} statusOptions={statusOptions} initialActiveId={activeId} initialDraft={draft?.body} />;
}
