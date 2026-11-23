import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PostJobForm, type PostJobSearch } from "@/components/employer/PostJobForm";
import { adoptGuestDraft } from "@/lib/guest-post";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/jobs/new")({
  head: () => pageHead("Post a job", "Describe the role in your own words and let AI write the job post."),
  validateSearch: (s: Record<string, unknown>): PostJobSearch => ({
    ...(typeof s["step"] === "string" ? { step: s["step"] } : {}),
    ...(typeof s["pack"] === "string" ? { pack: s["pack"] } : {}),
    ...(typeof s["session_id"] === "string" ? { session_id: s["session_id"] } : {}),
    ...(typeof s["client"] === "string" ? { client: s["client"] } : {}),
    ...(s["from"] === "guest" ? { from: "guest" } : {}),
  }),
  component: NewJob,
});

function NewJob() {
  const { company, session } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = useNavigate();
  // ?from=guest: move the job typed on /post-a-job into this employer's draft before the form reads it.
  const [fromGuest] = useState(() => search.from === "guest" && (adoptGuestDraft(session.userId) || true));
  useEffect(() => {
    if (search.from !== "guest") return;
    const { from: _from, ...rest } = search;
    void navigate({ to: "/employer/jobs/new", search: rest, replace: true });
  }, [search, navigate]);
  return <PostJobForm company={company} userId={session.userId} search={search} fromGuest={fromGuest} />;
}
