import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ResumeViewer } from "@/components/employer/ResumeViewer";

/** Only presentation around the existing click-to-sign viewer. */
export function ProfileResumeSheet({ open, onOpenChange, path, name, fileName }: { open: boolean; onOpenChange: (open: boolean) => void; path: string | null; name: string; fileName?: string | null | undefined }) {
  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent className="flex w-full flex-col rounded-none sm:max-w-3xl sm:rounded-l-2xl"><SheetHeader className="pr-8 text-left"><SheetTitle>{name}</SheetTitle><SheetDescription>{fileName || "Resume"}</SheetDescription></SheetHeader><div className="mt-4 min-h-0 flex-1 overflow-y-auto">{open ? <ResumeViewer path={path} name={fileName || name} /> : null}</div></SheetContent></Sheet>;
}