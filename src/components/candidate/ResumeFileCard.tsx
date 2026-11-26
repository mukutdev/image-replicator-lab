import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { SectionCard } from "@/components/app";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ResumeUploadBox } from "@/components/jobsanytime/ResumeUploadBox";
import { getMyCandidateProfile, upsertMyCandidateProfile } from "@/lib/db/profiles";
import { isStaleProcessing, parseMyResume } from "@/lib/resume-parse";
import { displayResumeFileName } from "@/lib/resume-file";

export const resumeFileName = (_path: string, original?: string | null) => displayResumeFileName(original);
export const candidateProfileKey = (userId: string) => ["candidate", "profile-file", userId] as const;

/** The only place a job seeker uploads, replaces or re-reads their resume file. */
export function ResumeFileCard({ userId, autoOpen = false }: { userId: string; autoOpen?: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: candidateProfileKey(userId), queryFn: getMyCandidateProfile });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (autoOpen && !q.isPending) box.current?.scrollIntoView({ block: "start" }); }, [autoOpen, q.isPending]);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const runParse = async () => {
    setParsing(true); setParseError(null);
    try { await parseMyResume(); toast.success("Resume read — your profile details were updated."); void qc.invalidateQueries({ queryKey: ["candidate"] }); }
    catch (e) { setParseError(e instanceof Error ? e.message : "We couldn't read your resume. Please try again in a minute."); }
    finally { setParsing(false); }
  };
  const onResume = async (path: string, fileName: string) => {
    await upsertMyCandidateProfile({ resume_path: path, resume_file_name: fileName });
    toast.success("Resume uploaded");
    void qc.invalidateQueries({ queryKey: ["candidate"] });
    void qc.invalidateQueries({ queryKey: ["resume-builder-has-resume", userId] });
    void runParse();
  };
  const c = q.data;
  const stale = isStaleProcessing(c?.resume_parse_status, c?.resume_parsed_at ?? c?.updated_at);
  return <div ref={box} id="resume-file" className="scroll-mt-24"><SectionCard title="Your resume file" description="PDF or Word (.docx), up to 5 MB. Only employers you apply to can open it.">
    {q.isPending ? <Skeleton className="h-16 w-full" /> : c?.resume_path ? <div className="space-y-3">
      <p className="flex min-w-0 items-center gap-2 text-sm text-ink"><FileText className="size-4 shrink-0 text-primary" aria-hidden /><span className="truncate">{resumeFileName(c.resume_path, c.resume_file_name)}</span></p>
      {parsing ? <p role="status" className="flex items-center gap-2 rounded-lg border border-border bg-background p-3 text-sm text-ink"><Loader2 className="size-4 animate-spin text-primary" aria-hidden />Reading your resume… this can take up to 30 seconds.</p>
        : parseError || stale ? <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><p>{parseError ?? "We couldn't read your resume. Please try again in a minute."}</p><Button variant="outline" size="sm" className="mt-2 min-h-11" onClick={() => void runParse()}>Try again</Button></div> : null}
      <div className="flex flex-wrap items-center gap-3"><ResumeUploadBox label="Replace" compact onUploaded={onResume} disabled={parsing} autoOpen={autoOpen} /><Button variant="link" className="min-h-11 px-0" disabled={parsing} onClick={() => void runParse()}>Read my resume again</Button></div>
    </div> : <div className="space-y-3"><p className="text-sm text-muted-foreground">No resume yet. Upload one, or build one below.</p><ResumeUploadBox onUploaded={onResume} disabled={parsing} autoOpen={autoOpen} /></div>}
  </SectionCard></div>;
}
