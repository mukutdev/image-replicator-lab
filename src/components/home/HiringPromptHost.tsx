import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSessionInfo } from "@/lib/auth";
import { closeHiringPrompt, hiringDestination, useHiringPromptOpen } from "@/lib/hiring-path";

/** Mounted once in PublicLayout: startHiring() goes straight to the right job form (the "How many employees?" question was removed, Aron Dec 5). */
export function HiringPromptHost() {
  const open = useHiringPromptOpen();
  const navigate = useNavigate();
  const { data: session } = useSessionInfo();
  useEffect(() => {
    if (!open) return;
    closeHiringPrompt();
    void navigate({ to: hiringDestination(session?.roles) });
  }, [open, navigate, session?.roles]);
  return null;
}
