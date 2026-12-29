import { AccountNameForm } from "@/components/jobsanytime/AccountNameForm";
import { AccountAside, FormLayout, PageContainer, SectionCard } from "@/components/app";
import { createFileRoute } from "@tanstack/react-router";
import { OptionalPassword } from "@/components/auth/OptionalPassword";
import { PageHeader } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";
import { AtsSection } from "@/components/employer/AtsSection";
import { WeeklyEmailSwitch } from "@/components/jobsanytime/WeeklyEmailSwitch";
import { DeleteAccountRequest } from "@/components/jobsanytime/AccountPrivacy";

export const Route = createFileRoute("/employer/settings")({
  head: () => pageHead("Employer account settings", "Manage optional password sign-in for your JobsAnytime employer account."),
  component: EmployerSettings,
});
function EmployerSettings() {
  const { session } = Route.useRouteContext();
  return (
    <PageContainer size="default" className="space-y-4">
      <PageHeader title="Account settings" description="Your name, how you sign in and your ATS." />
      <FormLayout aside={<AccountAside email={session.email} name={session.fullName} roleLabel="Employer" />}>
        <SectionCard title="Your name"><AccountNameForm name={session.fullName} /></SectionCard>
        <SectionCard title="Sign-in"><OptionalPassword /></SectionCard>
        <SectionCard title="Email preferences"><WeeklyEmailSwitch userId={session.userId} /></SectionCard>
        <AtsSection userId={session.userId} />
        <SectionCard title="Delete account"><DeleteAccountRequest email={session.email} /></SectionCard>
      </FormLayout>
    </PageContainer>
  );
}
