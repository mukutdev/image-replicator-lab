import { AccountNameForm } from "@/components/jobsanytime/AccountNameForm";
import { PageContainer, SectionCard } from "@/components/app";
import { SUPPORT_EMAIL } from "@/config/settings";
import { createFileRoute } from "@tanstack/react-router";
import { OptionalPassword } from "@/components/auth/OptionalPassword";
import { PageHeader } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/candidate/settings")({
  head: () => pageHead("Job seeker account settings", "Manage optional password sign-in for your JobsAnytime job seeker account."),
  component: CandidateSettings,
});
function CandidateSettings() { const { session } = Route.useRouteContext(); return <PageContainer size="narrow" className="space-y-4"><PageHeader title="Account settings" description="Your name and how you sign in." /><SectionCard title="Your name"><AccountNameForm name={session.fullName} /></SectionCard><SectionCard title="Sign-in"><OptionalPassword /></SectionCard><SectionCard title="Need help?"><p className="text-sm text-muted-foreground">Email us at <a className="font-medium text-primary hover:underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p></SectionCard></PageContainer>; }