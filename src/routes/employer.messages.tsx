import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { MessagesInbox, type InboxConversation } from "@/components/jobsanytime/MessagesInbox";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { pageHead } from "@/lib/seo";
import { takeContactDraft } from "@/lib/employer-contact";
import { employerConversations } from "@/mocks";
import { setStage, STAGES, useOutreach, type Stage } from "@/lib/recruit";

export const Route = createFileRoute("/employer/messages")({
  head: () => pageHead("Messages", "Talk with candidates about your open jobs."),
  component: EmployerMessages,
});

const statusOptions = STAGES as string[];

const avatar = (name: string) => (
  <Avatar className="size-10 shrink-0">
    <AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">
      {name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
    </AvatarFallback>
  </Avatar>
);

function EmployerMessages() {
  const [draft] = useState(() => takeContactDraft());
  const outreach = useOutreach();
  const [initial] = useState<InboxConversation[]>(() => {
    const recruit: InboxConversation[] = outreach.filter((o) => o.reply).map((o) => ({
      id: `rec::${o.candidateId}::${o.campaign}`, name: o.name, subtitle: `AI Recruit · ${o.campaign}`, detail: `Candidate · ${o.job}`,
      avatar: avatar(o.name), unread: o.stage === "Replied" ? 1 : 0, last_time: "Today", status: o.stage,
      messages: [{ id: "m1", mine: true, body: o.body, time: "9:30 AM" }, { id: "m2", mine: false, body: o.reply!, time: "10:05 AM" }],
    }));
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
    if (!draft) return [...recruit, ...base];
    const existing = base.find((c) => c.name === draft.name);
    if (existing) return base;
    return [
      { id: `new_${draft.id}`, name: draft.name, subtitle: draft.job, detail: `Candidate · ${draft.job}`, avatar: avatar(draft.name), unread: 0, last_time: "Now", status: "Contacted", messages: [] },
      ...recruit, ...base,
    ];
  });
  const activeId = draft ? (initial.find((c) => c.name === draft.name)?.id) : undefined;

  return <MessagesInbox initial={initial} statusOptions={statusOptions} initialActiveId={activeId} initialDraft={draft?.body} onStatusChange={(id, s) => { if (id.startsWith("rec::")) { const [, cid, camp] = id.split("::"); setStage(cid!, camp!, s as Stage); } }} />;
}
