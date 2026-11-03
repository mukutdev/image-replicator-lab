import { createFileRoute } from "@tanstack/react-router";
import { MessagesInbox } from "@/components/jobsanytime/MessagesInbox";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/messages")({
  head: () => pageHead("Messages", "Your conversations with candidates, in one place."),
  validateSearch: (s: Record<string, unknown>): { c?: string } => (typeof s["c"] === "string" ? { c: s["c"] } : {}),
  component: EmployerMessages,
});

function EmployerMessages() {
  const { session } = Route.useRouteContext();
  const { c } = Route.useSearch();
  return <MessagesInbox side="employer" userId={session.userId} initialId={c} />;
}
