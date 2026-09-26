import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/search")({
  head: () => pageHead("Search candidates", "Search every candidate profile by skill, location and availability."),
  component: SearchPage,
});

function SearchPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Search candidates" description="Search every candidate profile by skill, location and availability." />
      <p className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        This page arrives in a later step.
      </p>
    </div>
  );
}
