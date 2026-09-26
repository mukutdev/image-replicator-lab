import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { plans } from "@/mocks";

export const Route = createFileRoute("/employer/billing")({
  head: () => ({
    meta: [
      { title: "Billing & plans — JobsAnytime" },
      { name: "description", content: "Review your JobsAnytime plan and job post limits." },
      { property: "og:title", content: "Billing & plans — JobsAnytime" },
      { property: "og:description", content: "Choose the plan that matches your hiring volume." },
    ],
  }),
  component: EmployerBilling,
});

function EmployerBilling() {
  const employerPlans = plans.filter((p) => p.audience === "employer");

  return (
    <div className="space-y-6">
      <PageHeader title="Billing" description="You are currently on the Growth plan." />
      <div className="grid gap-4 md:grid-cols-3">
        {employerPlans.map((plan) => (
          <div key={plan.id} className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold">{plan.name}</h2>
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
            {plan.recommended ? (
              <Button className="mt-6 w-full bg-primary text-primary-foreground hover:bg-primary-hover">
                Current plan
              </Button>
            ) : (
              <Button variant="outline" className="mt-6 w-full">
                Switch
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
