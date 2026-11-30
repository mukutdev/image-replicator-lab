import { useState } from "react";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ResumeViewer } from "@/components/employer/ResumeViewer";

/** Private resume URLs remain inside the existing viewer, never in admin query data. */
export function AdminResume({ path, fileName, name, email, jobTitle }: {
  path: string | null;
  fileName: string | null;
  name: string;
  email: string | null;
  jobTitle?: string | null;
}) {
  const [open, setOpen] = useState(false);
  if (!path) return <p className="text-xs text-muted-foreground">No resume</p>;
  return (
    <>
      <Button data-tour="admin-view-resume" variant="outline" size="sm" onClick={() => setOpen(true)}><FileText className="size-4" aria-hidden />View resume</Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="flex w-full flex-col rounded-none p-4 sm:max-w-3xl sm:rounded-l-2xl sm:p-6">
          <SheetHeader className="shrink-0 pr-8 text-left">
            <SheetTitle className="break-words">{name}</SheetTitle>
            <SheetDescription className="break-all">{email}</SheetDescription>
            {jobTitle ? <p className="break-words text-sm font-medium text-foreground">{jobTitle}</p> : null}
            {fileName ? <p className="break-words text-xs text-muted-foreground">{fileName}</p> : null}
          </SheetHeader>
          <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
            {open ? <ResumeViewer path={path} name={fileName || name} /> : null}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}