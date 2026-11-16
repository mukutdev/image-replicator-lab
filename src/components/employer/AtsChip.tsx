import { useQuery } from "@tanstack/react-query";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { atsChip, atsLogQuery, atsStatusQuery, latestByApplication } from "@/lib/ats";
import { cn } from "@/lib/utils";

/** "In ATS" / "Sending…" / "ATS failed" for one application; shares the applicants page's cached reads. */
export function AtsChip({ userId, applicationId }: { userId: string; applicationId: string }) {
  const st = useQuery({ ...atsStatusQuery(userId), enabled: !!userId });
  const log = useQuery({ ...atsLogQuery(userId, null, 200), enabled: !!userId && !!st.data?.connected });
  const c = atsChip(latestByApplication(log.data).get(applicationId));
  if (!c) return null;
  const chip = <span className={cn("rounded-full px-2 py-0.5 text-[11px]", c.tone === "ok" ? "bg-success-bg text-success-fg" : c.tone === "fail" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")}>{c.label}</span>;
  return c.tip ? <TooltipProvider delayDuration={200}><Tooltip><TooltipTrigger asChild>{chip}</TooltipTrigger><TooltipContent>{c.tip}</TooltipContent></Tooltip></TooltipProvider> : chip;
}
