import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/app";
import { AdminUsers } from "@/components/admin/AdminUsers";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/employers")({
  head: () => pageHead("Admin · Employers", "Every hiring account on the platform."),
  validateSearch: (s: Record<string, unknown>): { q?: string } => (typeof s["q"] === "string" ? { q: s["q"] } : {}),
  component: EmployersPage,
});

function EmployersPage() {
  const { q } = Route.useSearch();
  return <PageContainer size="default"><AdminUsers key={q ?? ""} role="employer" initialQuery={q ?? ""} /></PageContainer>;
}

