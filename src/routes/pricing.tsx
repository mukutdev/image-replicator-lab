import { createFileRoute, redirect } from "@tanstack/react-router";

/** Prices are not shown on public pages; /pricing sends visitors to the employers page. */
export const Route = createFileRoute("/pricing")({
  beforeLoad: () => {
    throw redirect({ to: "/employers", replace: true });
  },
});
