import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { BulkJobPaste } from "@/components/employer/BulkJobPaste";
import { useSessionInfo } from "@/lib/auth";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/recruiters/paste")({ head: () => pageHead("Paste your jobs", "Paste multiple jobs and review your drafts before posting with JobsAnytime."), component: GuestPaste });
function GuestPaste() {
  const { data: session } = useSessionInfo(); const companyId = session?.company?.["id"];
  return <PublicLayout><section className="mx-auto max-w-5xl px-4 py-8 sm:px-6"><BulkJobPaste key={session?.userId ?? "guest"} {...(session?.roles.includes("employer") && typeof companyId === "string" ? { userId: session.userId, companyId } : {})} /></section></PublicLayout>;
}
