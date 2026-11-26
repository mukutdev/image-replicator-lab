import { createFileRoute } from "@tanstack/react-router";
import { PageContainer } from "@/components/app";
import { BulkJobPaste } from "@/components/employer/BulkJobPaste";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/employer/recruiter/paste")({ head: () => pageHead("Recruiter job drafts", "Review and submit multiple jobs using your JobsAnytime recruiter trial."), component: EmployerPaste });
function EmployerPaste() { const { session, company } = Route.useRouteContext(); return <PageContainer size="wide"><BulkJobPaste userId={session.userId} companyId={company.id} /></PageContainer>; }
