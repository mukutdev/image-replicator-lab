import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
export function HelpTip({ text }: { text: string }) {
  return <TooltipProvider delayDuration={150}><Tooltip><TooltipTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label={text} className="size-7 shrink-0 text-muted-foreground"><CircleHelp className="size-4" /></Button></TooltipTrigger><TooltipContent className="max-w-xs">{text}</TooltipContent></Tooltip></TooltipProvider>;
}