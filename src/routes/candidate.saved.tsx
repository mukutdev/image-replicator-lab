import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";

export const Route = createFileRoute("/candidate/saved")({
  head: () => ({
    meta: [
      { title: "Saved jobs — JobsAnytime" },
      { name: "description", content: "Jobs you've bookmarked to revisit later." },
      { property: "og:title", content: "Saved jobs — JobsAnytime" },
      { property: "og:description", content: "Jobs you've bookmarked to revisit later." },
    ],
  }),
  component: SavedPage,
});

function SavedPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Saved jobs" description="Jobs you've bookmarked to revisit later." />
      <p className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        This page arrives in a later step.
      </p>
    </div>
  );
}
