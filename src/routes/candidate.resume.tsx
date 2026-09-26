import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";

export const Route = createFileRoute("/candidate/resume")({
  head: () => ({
    meta: [
      { title: "Resume — JobsAnytime" },
      { name: "description", content: "Upload and manage the resume employers see." },
      { property: "og:title", content: "Resume — JobsAnytime" },
      { property: "og:description", content: "Upload and manage the resume employers see." },
    ],
  }),
  component: ResumePage,
});

function ResumePage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Resume" description="Upload and manage the resume employers see." />
      <p className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        This page arrives in a later step.
      </p>
    </div>
  );
}
