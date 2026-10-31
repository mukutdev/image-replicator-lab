import { Check, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type UploadState = "uploading" | "processing" | "done";

/** Real upload progress: file name, %, bar, cancel while uploading, green check when done. */
export function UploadProgress({ fileName, pct, state, onCancel }: {
  fileName: string;
  pct: number;
  state: UploadState;
  onCancel?: (() => void) | undefined;
}) {
  return (
    <div className="rounded-lg border border-border bg-background p-3" role="status" aria-live="polite">
      <div className="flex items-center gap-2 text-sm">
        {state === "done" ? (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-match-strong text-match-strong-foreground">
            <Check className="size-4" aria-hidden />
          </span>
        ) : (
          <FileText className="size-4 shrink-0 text-primary" aria-hidden />
        )}
        <span className="min-w-0 flex-1 truncate font-medium text-ink">{fileName}</span>
        {state === "uploading" ? (
          <>
            <span className="nums shrink-0 text-xs font-semibold text-muted-foreground">{pct}%</span>
            {onCancel ? (
              <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label="Cancel upload" onClick={onCancel}>
                <X className="size-4" />
              </Button>
            ) : null}
          </>
        ) : (
          <span className={cn("shrink-0 text-xs font-semibold", state === "done" ? "text-match-strong-foreground" : "text-muted-foreground")}>
            {state === "done" ? "Uploaded" : "Processing…"}
          </span>
        )}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-[width] duration-200 ease-out", state === "done" ? "bg-match-strong" : "bg-primary")}
          style={{ width: `${state === "uploading" ? pct : 100}%` }}
        />
      </div>
    </div>
  );
}
