import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old /employer/plan links open Billing, keeping any query string. */
export const Route = createFileRoute("/employer/plan")({
  beforeLoad: ({ location }) => {
    throw redirect({ href: `/employer/billing${location.searchStr ?? ""}`, replace: true });
  },
});
