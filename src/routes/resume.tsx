import { createFileRoute } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { ResumeHubCards } from "@/components/resume/ResumeHubCards";
import { RESUME_PRIVACY } from "@/lib/resume-hub";
import { seoPageHead } from "@/lib/seo-pages";

export const Route = createFileRoute("/resume")({
  head: () => seoPageHead(null, { title: "Free AI Resume Builder — JobsAnytime", description: "Upload your resume, build one with AI help, or edit the one you have. Free for job seekers." }, "/resume"),
  component: ResumeHubPage,
});

function ResumeHubPage() {
  return (
    <PublicLayout>
      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 md:py-16">
        <h1 className="text-3xl font-bold text-ink sm:text-4xl">Your resume</h1>
        <p className="mt-2 max-w-2xl text-base text-muted-foreground sm:text-lg">Pick one. It's free, and you can change it any time.</p>
        <ResumeHubCards className="mt-8" />
        <p className="mt-6 flex items-start gap-2 text-sm text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{RESUME_PRIVACY}</p>
      </section>
    </PublicLayout>
  );
}
