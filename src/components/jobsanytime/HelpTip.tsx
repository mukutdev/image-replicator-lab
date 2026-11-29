import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
/** "?" help: opens on tap/click (works on phones), not only on hover. */
export function HelpTip({ text }: { text: string }) {
  return <Popover><PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label={text} className="size-7 shrink-0 text-muted-foreground" onClick={e => e.stopPropagation()}><CircleHelp className="size-4" /></Button></PopoverTrigger><PopoverContent side="top" className="w-auto max-w-xs p-3 text-sm">{text}</PopoverContent></Popover>;
}
