import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";

export const Route = createFileRoute("/candidate/whatsapp")({
  head: () => ({
    meta: [
      { title: "WhatsApp alerts — JobsAnytime" },
      { name: "description", content: "Manage the number and frequency of WhatsApp job alerts." },
      { property: "og:title", content: "WhatsApp alerts — JobsAnytime" },
      { property: "og:description", content: "Manage the number and frequency of WhatsApp job alerts." },
    ],
  }),
  component: WhatsappPage,
});

function WhatsappPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="WhatsApp alerts" description="Manage the number and frequency of WhatsApp job alerts." />
      <p className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        This page arrives in a later step.
      </p>
    </div>
  );
}
