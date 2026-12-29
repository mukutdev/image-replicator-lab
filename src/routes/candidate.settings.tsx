import { AccountNameForm } from "@/components/jobsanytime/AccountNameForm";
import { AccountAside, FormLayout, PageContainer, SectionCard } from "@/components/app";
import { createFileRoute } from "@tanstack/react-router";
import { OptionalPassword } from "@/components/auth/OptionalPassword";
import { PageHeader } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";
import { WeeklyEmailSwitch } from "@/components/jobsanytime/WeeklyEmailSwitch";
import { DeleteAccountRequest, PrivacySwitches } from "@/components/jobsanytime/AccountPrivacy";

export const Route = createFileRoute("/candidate/settings")({
  head: () => pageHead("Job seeker account settings", "Manage optional password sign-in for your JobsAnytime job seeker account."),
  component: CandidateSettings,
});
function CandidateSettings() {
  const { session } = Route.useRouteContext();
  return (
    <PageContainer size="default" className="space-y-4">
      <PageHeader title="Account settings" description="Your name and how you sign in." />
      <FormLayout aside={<AccountAside email={session.email} name={session.fullName} roleLabel="Job seeker" />}>
        <SectionCard tourTarget="settings-name" title="Your name"><AccountNameForm name={session.fullName} /></SectionCard>
        <SectionCard tourTarget="settings-signin" title="Sign-in"><OptionalPassword /></SectionCard>
        <SectionCard tourTarget="settings-email" title="Email preferences"><WeeklyEmailSwitch userId={session.userId} /></SectionCard>
        <SectionCard title="Privacy"><PrivacySwitches userId={session.userId} /></SectionCard>
        <SectionCard title="Delete account"><DeleteAccountRequest email={session.email} /></SectionCard>
      </FormLayout>
    </PageContainer>
  );
}
