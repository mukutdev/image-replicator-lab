import { createFileRoute, Link } from "@tanstack/react-router";
import { useRoleShown } from "@/components/home/useWhoChoice";
import { ArrowRight, BellRing, MessageCircle, Search, ShieldCheck } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { ResumeHubCards, hubCardClass } from "@/components/resume/ResumeHubCards";
import { alertDestination } from "@/lib/audit-behavior";
import { useSessionInfo } from "@/lib/auth";
import { RESUME_PRIVACY } from "@/lib/resume-hub";
import { seoPageHead } from "@/lib/seo-pages";

export const Route = createFileRoute("/job-seekers")({
  head: () => seoPageHead(null, { title: "For Job Seekers: Free Tools & Job Alerts — JobsAnytime", description: "Upload or build your resume, browse local jobs, get job alerts by email and apply in Jewish communities." }, "/job-seekers"),
  component: JobSeekersPage,
});

function JobSeekersPage() {
  useRoleShown();
  const { data: session } = useSessionInfo();
  const body = (Icon: typeof Search, title: string, text: string) => <>
    <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-6" aria-hidden /></span>
    <span className="min-w-0 flex-1"><span className="block text-lg font-semibold text-ink">{title}</span><span className="mt-0.5 block text-sm text-muted-foreground">{text}</span></span>
    <ArrowRight className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden />
  </>;
  return (
    <PublicLayout>
      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 md:py-16">
        <h1 className="text-3xl font-bold text-ink sm:text-4xl">Find your next job</h1>
        <p className="mt-2 max-w-2xl text-base text-muted-foreground sm:text-lg">Everything for job seekers, one tap away. Free.</p>

        <h2 className="mt-8 text-lg font-semibold text-ink">Your resume</h2>
        <ResumeHubCards className="mt-3" />

        <h2 className="mt-8 text-lg font-semibold text-ink">Jobs</h2>
        <ul className="mt-3 grid gap-3 md:grid-cols-3">
          <li><Link to="/jobs" className={hubCardClass}>{body(Search, "Browse Jobs", "See every open job near you")}</Link></li>
          <li><Link {...alertDestination(session?.roles)} className={hubCardClass}>{body(BellRing, "Get Job Alerts", "New jobs by email")}</Link></li>
          <li><Link to="/whatsapp" className={hubCardClass}>{body(MessageCircle, "Jobs on WhatsApp", "New jobs sent to your WhatsApp")}</Link></li>
        </ul>

        <p className="mt-6 flex items-start gap-2 text-sm text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{RESUME_PRIVACY}</p>
      </section>
    </PublicLayout>
  );
}
