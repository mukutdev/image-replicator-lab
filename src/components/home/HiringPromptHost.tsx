import { lazy, Suspense } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSessionInfo } from "@/lib/auth";
import { closeHiringPrompt, hiringDestination, saveHeadcount, useHiringPromptOpen } from "@/lib/hiring-path";

const HeadcountDialog = lazy(() => import("@/components/home/HeadcountDialog"));

/** Mounted once in PublicLayout: shows the headcount prompt opened by startHiring(), then opens the job form. */
export function HiringPromptHost() {
  const open = useHiringPromptOpen();
  const navigate = useNavigate();
  const { data: session } = useSessionInfo();
  if (!open) return null;
  const done = (n: number | null) => {
    saveHeadcount(n);
    closeHiringPrompt();
    void navigate({ to: hiringDestination(session?.roles) });
  };
  return <Suspense fallback={null}><HeadcountDialog onDone={done} /></Suspense>;
}
