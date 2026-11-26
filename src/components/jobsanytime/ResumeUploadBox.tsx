import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { UploadProgress, type UploadState } from "@/components/ui/upload-progress";
import { DbFriendlyError } from "@/lib/db/errors";
import { uploadResume } from "@/lib/db/storage";
import { cn } from "@/lib/utils";
import { cleanResumeFileName } from "@/lib/resume-file";

interface Props {
  /** Called with the new resume_path and original file name after the file is stored. */
  onUploaded: (path: string, fileName: string) => Promise<void> | void;
  /** Compact button style (e.g. "Replace" next to an existing resume). */
  label?: string;
  compact?: boolean;
  /** Disables picking a new file (e.g. while the resume is being read). */
  disabled?: boolean;
  /** Open the file picker once on mount (Resume Hub "Upload Resume"). Browsers may ignore it without a recent click. */
  autoOpen?: boolean;
}

const ACCEPT = "application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Drag-and-drop resume upload with real progress, cancel, and friendly validation errors. */
export function ResumeUploadBox({ onUploaded, label = "Upload resume", compact, disabled, autoOpen }: Props) {
  const [fileName, setFileName] = useState("");
  const [pct, setPct] = useState(0);
  const [state, setState] = useState<UploadState | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (!autoOpen || opened.current || disabled) return;
    opened.current = true;
    const el = input.current;
    if (!el) return;
    el.closest("label")?.focus();
    try { el.showPicker ? el.showPicker() : el.click(); } catch { el.click(); }
  }, [autoOpen, disabled]);

  const start = async (f: File | undefined) => {
    if (!f || state === "uploading" || state === "processing") return;
    setErr(null);
    setFileName(f.name);
    setPct(0);
    // Validate before any bytes are sent (throws a friendly message).
    const controller = new AbortController();
    abort.current = controller;
    try {
      setState("uploading");
      const path = await uploadResume(f, setPct, controller.signal);
      setState("processing");
      await onUploaded(path, cleanResumeFileName(f.name));
      setState("done");
    } catch (e) {
      setState(null);
      if (e instanceof DbFriendlyError && e.message === "Upload cancelled.") return;
      setErr(e instanceof DbFriendlyError ? e.message : "The upload failed. Please try again.");
    } finally {
      abort.current = null;
    }
  };

  const busy = state === "uploading" || state === "processing";

  return (
    <div className="space-y-2">
      {state ? (
        <UploadProgress fileName={fileName} pct={pct} state={state} onCancel={state === "uploading" ? () => abort.current?.abort() : undefined} />
      ) : null}
      {!busy && state !== "done" ? (
        <label
          aria-disabled={disabled || undefined}
          onDragOver={(e) => { if (disabled) return; e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (disabled) return;
            void start(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors",
            disabled ? "pointer-events-none opacity-50" : "cursor-pointer",
            compact
              ? "inline-flex px-3 py-1.5 text-primary hover:bg-primary/5"
              : cn("flex border-2 border-dashed px-4 py-6", dragging ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground hover:border-primary/40 hover:text-ink"),
          )}
        >
          <Upload className="size-4" aria-hidden />
          {compact ? label : <span>Drag your resume here, or <span className="font-semibold text-primary">browse</span> — PDF or Word, up to 5 MB</span>}
          <input ref={input} type="file" className="sr-only" accept={ACCEPT} disabled={disabled} onChange={(e) => { void start(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      ) : null}
      {state === "done" && compact ? (
        <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setState(null)}>{label} another</button>
      ) : null}
      {err ? <p role="alert" className="text-sm text-destructive">{err}</p> : null}
    </div>
  );
}
