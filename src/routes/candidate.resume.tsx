import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { ResumeUploadBox } from "@/components/jobsanytime/ResumeUploadBox";
import { Button } from "@/components/ui/button";
import { getMyCandidateProfile, upsertMyCandidateProfile } from "@/lib/db/profiles";
import { pageHead } from "@/lib/seo";
const resumeQuery = (userId: string) => ({ queryKey: ["candidate", "resume", userId], queryFn: getMyCandidateProfile });
export const Route = createFileRoute("/candidate/resume")({
  head: () => pageHead("Your resume", "Upload and manage your resume. We read it to fill in your profile."),
  loader: ({ context }) => context.queryClient.ensureQueryData(resumeQuery(context.session.userId)),
  component: ResumePage,
});
function ResumePage() {
  const { session } = Route.useRouteContext();
  const { data } = useSuspenseQuery(resumeQuery(session.userId));
  const qc = useQueryClient();
  const upload = async (path: string) => { await upsertMyCandidateProfile({ resume_path: path }); await qc.invalidateQueries({ queryKey: ["candidate"] }); toast.success("Resume uploaded"); };
  return <div className="mx-auto max-w-3xl space-y-6"><PageHeader title="Your resume" /><section className="space-y-4 border-y border-border py-6"><h2 className="font-semibold text-ink">Uploaded resume</h2><p className="text-sm text-muted-foreground">{data?.resume_path ? "Your resume is on file. We read it to fill in your profile — check and edit the details on your profile page." : "No resume uploaded yet."}</p><ResumeUploadBox label={data?.resume_path ? "Replace resume" : "Upload resume"} onUploaded={upload} /><Button asChild variant="outline"><Link to="/candidate/profile">Manage profile and privacy</Link></Button></section><section className="py-4"><h2 className="text-xl font-semibold text-ink">AI Resume Builder · Coming soon</h2><p className="mt-2 text-sm text-muted-foreground">Build a polished resume from your profile, right here.</p></section></div>;
}
