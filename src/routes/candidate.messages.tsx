import { createFileRoute } from "@tanstack/react-router";
import { MessagesInbox } from "@/components/jobsanytime/MessagesInbox";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/candidate/messages")({
  head: () => pageHead("Messages", "Your conversations with employers, in one place."),
  validateSearch: (s: Record<string, unknown>): { c?: string } => (typeof s["c"] === "string" ? { c: s["c"] } : {}),
  component: CandidateMessages,
});

function CandidateMessages() {
  const { session } = Route.useRouteContext();
  const { c } = Route.useSearch();
  return <MessagesInbox side="candidate" userId={session.userId} initialId={c} />;
}
