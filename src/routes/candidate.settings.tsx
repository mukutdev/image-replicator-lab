import { AccountNameForm } from "@/components/jobsanytime/AccountNameForm";
import { PageContainer } from "@/components/app";
import { SUPPORT_EMAIL } from "@/config/settings";
import { createFileRoute } from "@tanstack/react-router";
import { OptionalPassword } from "@/components/auth/OptionalPassword";
import { PageHeader } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/candidate/settings")({
  head: () => pageHead("Job seeker account settings", "Manage optional password sign-in for your JobsAnytime job seeker account."),
  component: CandidateSettings,
});
function CandidateSettings() { const { session } = Route.useRouteContext(); return <PageContainer size="narrow"><PageHeader title="Account settings" /><AccountNameForm name={session.fullName} /><OptionalPassword /><p className="text-sm text-muted-foreground">Support: <a className="text-primary" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p></PageContainer>; }