import { createFileRoute, Outlet } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";

export const Route = createFileRoute("/jobs")({
  component: () => (
    <PublicLayout>
      <Outlet />
    </PublicLayout>
  ),
});
