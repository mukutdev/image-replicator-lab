import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PageHeader, StatTile } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { PricingSections } from "@/components/pricing/PricingSections";

export const Route = createFileRoute("/employers")({
  head: () => ({
    meta: [
      { title: "For employers — JobsAnytime" },
      {
        name: "description",
        content: "Post a role and get ranked candidate matches with the reasoning behind every tier.",
      },
      { property: "og:title", content: "For employers — JobsAnytime" },
      {
        property: "og:description",
        content: "Hire faster across Jewish communities nationwide with explained candidate matches.",
      },
    ],
  }),
  component: EmployersPage,
});

function EmployersPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <PageHeader
          eyebrow="For employers"
          title="Hire across Jewish communities nationwide with explained matches"
          description="Every candidate arrives with a match tier and the reasons behind it, so your team spends time on the right conversations."
          action={
            <Button asChild className="bg-primary text-primary-foreground hover:bg-primary-hover">
              <Link to="/employer/jobs/new">Post a Job</Link>
            </Button>
          }
        />

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <StatTile label="Average time to first match" value="4 hrs" />
          <StatTile label="Active candidates" value="2,400" hint="NY and NJ" />
          <StatTile label="Employers hiring" value="380" />
        </div>

        <div className="mt-12 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold text-ink">Pricing</h2>
          <Link to="/pricing" className="text-sm font-semibold text-primary hover:underline">Full pricing and FAQ</Link>
        </div>
        <div className="mt-4"><PricingSections /></div>
      </div>
    </PublicLayout>
  );
}
