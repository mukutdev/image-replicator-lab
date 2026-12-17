import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRoleShown } from "@/components/home/useWhoChoice";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PublicRouteError, PublicRouteNotFound } from "@/components/jobsanytime/PublicRouteStates";
import { Guided } from "@/components/candidate/ResumeGuided";
import { rememberReturnTo } from "@/lib/auth";
import { saveGuestResumeAnswers } from "@/lib/guest-resume";
import { resumeStartPath } from "@/lib/resume-hub";
import { pageHead } from "@/lib/seo";

/** C3: "Build My Resume — Free" for visitors. The questions open right away; sign-up comes at the end and the answers carry over. */
export const Route = createFileRoute("/resume-builder")({
  head: () => pageHead("Build Your Resume Free with AI — JobsAnytime", "Answer a few simple questions and we write your resume for you. Free."),
  errorComponent: PublicRouteError,
  notFoundComponent: PublicRouteNotFound,
  component: GuestResumeBuilder,
});

function GuestResumeBuilder() {
  useRoleShown();
  const navigate = useNavigate();
  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">Build your resume — free</h1>
        <p className="mt-1 text-muted-foreground">Answer a few questions in your own words. We write the resume for you.</p>
        <div className="mt-6">
          <Guided
            onCancel={() => void navigate({ to: "/resume" })}
            guest={{ onFinish: (a) => { saveGuestResumeAnswers(a); rememberReturnTo(resumeStartPath("guided")); void navigate({ to: "/signup", search: { as: "seeker" } }); } }}
          />
        </div>
      </div>
    </PublicLayout>
  );
}
