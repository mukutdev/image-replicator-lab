import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/employer/ComingSoon";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/employer/receipt/$invoiceId")({
  head: () => pageHead("Receipts", "Your payment receipts will be available once payments launch."),
  component: () => <ComingSoon name="Receipts" description="Your payment receipts will be available once payments launch." />,
});
