import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";

export const Route = createFileRoute("/candidate/alerts")({
  head: () => ({
    meta: [
      { title: "Job alerts — JobsAnytime" },
      { name: "description", content: "Choose which new jobs you hear about." },
      { property: "og:title", content: "Job alerts — JobsAnytime" },
      { property: "og:description", content: "Choose which new jobs you hear about." },
    ],
  }),
  component: AlertsPage,
});

function AlertsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Job alerts" description="Choose which new jobs you hear about." />
      <p className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        This page arrives in a later step.
      </p>
    </div>
  );
}
