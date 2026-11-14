import { createFileRoute } from "@tanstack/react-router";
import { requireRole } from "@/lib/auth";
import { DesignSystemGallery } from "@/components/app/DesignSystemGallery";

/**
 * Design-system gallery. Not linked from anywhere, marked noindex, and only
 * reachable by admins. Open it by typing /dev/ui.
 */
export const Route = createFileRoute("/dev/ui")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Design system — JobsAnytime" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  beforeLoad: ({ location, context }) => requireRole("admin", location.href, context.queryClient),
  component: DesignSystemGallery,
});
