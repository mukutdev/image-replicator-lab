import { AccountNameForm } from "@/components/jobsanytime/AccountNameForm";
import { PageContainer } from "@/components/app";
import { SUPPORT_EMAIL } from "@/config/settings";
import { createFileRoute } from "@tanstack/react-router";
import { OptionalPassword } from "@/components/auth/OptionalPassword";
import { PageHeader } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/settings")({
  head: () => pageHead("Employer account settings", "Manage optional password sign-in for your JobsAnytime employer account."),
  component: EmployerSettings,
});
function EmployerSettings() { const { session } = Route.useRouteContext(); return <PageContainer size="narrow"><PageHeader title="Account settings" /><AccountNameForm name={session.fullName} /><OptionalPassword /><p className="text-sm text-muted-foreground">Support: <a className="text-primary" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p></PageContainer>; }