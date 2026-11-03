import { SHOW_UPCOMING } from "@/config/features";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/employers")({
  head: () => ({
    meta: [
      { title: "For employers — JobsAnytime" },
      {
        name: "description",
        content: "Post your job free and review applications from job seekers across Jewish communities.",
      },
      { property: "og:title", content: "For employers — JobsAnytime" },
      {
        property: "og:description",
        content: "Hire in Jewish communities. Post your job free and manage applications.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EmployersPage,
});

const points = [
  "Post jobs and review real applications in one place.",
  SHOW_UPCOMING ? "AI candidate matches and WhatsApp alerts are coming soon." : "Check suggested candidates for your live jobs.",
  "Active in NY & NJ communities now, expanding.",
];

function EmployersPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <PageHeader
          eyebrow="For employers"
          title="Hire across Jewish communities"
          description="Serving Jewish communities across America, and growing. Your team spends time on the right conversations."
          action={
            <Button asChild className="bg-primary text-primary-foreground hover:bg-primary-hover">
              <Link to="/employer/jobs/new">Post your job free</Link>
            </Button>
          }
        />

        <ul className="mt-8 grid gap-3 sm:grid-cols-3">
          {points.map((p) => (
            <li key={p} className="flex gap-2 rounded-xl border border-border bg-surface p-4 text-sm text-foreground">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              {p}
            </li>
          ))}
        </ul>

        <div className="mt-10 rounded-xl border border-border bg-surface p-6 text-center">
          <h2 className="text-xl font-bold text-ink">Ready to hire?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Create your job post in a few minutes.</p>
          <Button asChild size="lg" className="mt-4">
            <Link to="/employer/jobs/new">Post your job free</Link>
          </Button>
        </div>
      </div>
    </PublicLayout>
  );
}
