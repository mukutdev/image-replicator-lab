import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/company")({
  head: () => pageHead("Company profile", "How candidates see Lakewood Home Furnishings."),
  component: CompanyPage,
});

function CompanyPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Company profile" description="How candidates see Lakewood Home Furnishings." />
      <p className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        This page arrives in a later step.
      </p>
    </div>
  );
}
