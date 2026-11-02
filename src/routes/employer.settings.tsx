import { createFileRoute } from "@tanstack/react-router";
import { OptionalPassword } from "@/components/auth/OptionalPassword";
import { PageHeader } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/settings")({
  head: () => pageHead("Employer account settings", "Manage optional password sign-in for your JobsAnytime employer account."),
  component: EmployerSettings,
});
function EmployerSettings() { return <div className="mx-auto max-w-3xl space-y-6"><PageHeader title="Account settings" /><OptionalPassword /></div>; }