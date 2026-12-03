import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRoleShown } from "@/components/home/useWhoChoice";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PostJobForm } from "@/components/employer/PostJobForm";
import { useSessionInfo } from "@/lib/auth";
import { GUEST_RETURN } from "@/lib/guest-post";
import { seoPageHead } from "@/lib/seo-pages";

export const Route = createFileRoute("/post-a-job")({
  head: () => seoPageHead(null, { title: "Post a job free — JobsAnytime", description: "Describe the job in your own words and let AI write the post. No sign-in needed to start." }, "/post-a-job"),
  component: PostAJobPage,
});

function PostAJobPage() {
  useRoleShown();
  const navigate = useNavigate();
  const { data: session } = useSessionInfo();
  // The draft is already saved on this device; sign-in (or an existing session) picks it up on the final step.
  const submit = () => {
    if (session) void navigate(GUEST_RETURN);
    else void navigate({ to: "/signup", search: { as: "employer", job: "saved" } });
  };
  return (
    <PublicLayout>
      <div className="py-6 sm:py-10"><PostJobForm guest onGuestSubmit={submit} aiSignInHref="/post-a-job" /></div>
    </PublicLayout>
  );
}
