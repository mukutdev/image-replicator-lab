import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { authSession } from "@/lib/auth-session";
import { completeQuickApply, entriesForEmail, quickApplyInline, readEntries } from "@/lib/quick-apply";

/** When a signed-in user has saved signed-out applications for their email, sends them once and confirms with a toast. */
export function QuickApplySender() {
  const qc = useQueryClient();
  const session = useSyncExternalStore(authSession.subscribe, authSession.snapshot, () => null);
  const email = session?.user.email ?? "";
  useEffect(() => {
    if (!email) return;
    const timer = window.setTimeout(() => {
      if (quickApplyInline.active || !entriesForEmail(readEntries(), email).length) return;
      void completeQuickApply(email).then(({ results, entries }) => {
        if (quickApplyInline.active) return;
        for (const r of results) {
          if (r.status !== "applied") continue;
          const title = entries.find(e => e.pending_id === r.pending_id)?.job_title ?? "the job";
          toast.success(`Your application to ${title} was sent.`);
        }
        if (results.some(r => r.status === "applied")) {
          void qc.invalidateQueries({ queryKey: ["candidate"] });
          void import("@/lib/resume-parse").then(m => m.parseMyResume()).catch(() => {});
        }
      }).catch(() => { /* kept for the next visit */ });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [email, qc]);
  return null;
}
