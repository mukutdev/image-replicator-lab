import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PageHeader, StatTile } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { plans } from "@/mocks";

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
  const employerPlans = plans.filter((p) => p.audience === "employer");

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

        <h2 className="mt-12 text-lg font-semibold">Plans</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {employerPlans.map((plan) => (
            <div
              key={plan.id}
              className="rounded-xl border border-border bg-surface p-6 transition-shadow hover:shadow-card-hover"
            >
              {plan.recommended ? (
                <span className="inline-flex rounded-full bg-featured/20 px-3 py-1 text-xs font-semibold text-ink">
                  Most popular
                </span>
              ) : null}
              <h3 className="mt-2 text-lg font-semibold">{plan.name}</h3>
              <p className="nums mt-1 text-xl font-bold text-ink">
                ${plan.price}
                <span className="text-sm font-medium text-muted-foreground">/{plan.interval}</span>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">{plan.description}</p>
              <ul className="mt-4 space-y-2 text-sm">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="text-primary" aria-hidden>
                      •
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}
