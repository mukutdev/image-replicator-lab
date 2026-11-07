import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/candidate/resume")({
  head: () => pageHead("Profile & resume", "Manage your resume in your job seeker profile."),
  beforeLoad: () => { throw redirect({ to: "/candidate/profile", hash: "resume", replace: true }); },
});
