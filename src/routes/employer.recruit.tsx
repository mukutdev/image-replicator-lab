import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/recruit")({
  head: () => pageHead("Recruit", "Promote your jobs and invite candidates to apply."),
  component: RecruitPage,
});

function RecruitPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Recruit" description="Promote your jobs and invite candidates to apply." />
      <p className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        This page arrives in a later step.
      </p>
    </div>
  );
}
