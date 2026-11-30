import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen, CircleHelp, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { listedGuides } from "@/lib/help-tours";
import { useTour } from "./TourProvider";
import { cn } from "@/lib/utils";

/** Public pages (Find jobs, job page) show the help button only when they have a tour. */
export function PublicTourHelp() {
  const { currentTour } = useTour();
  return currentTour ? <TourHelpMenu className="text-ink-foreground hover:bg-ink-foreground/10 hover:text-ink-foreground" /> : null;
}

export function TourHelpMenu({ className }: { className?: string } = {}) {
  const { currentTour, guides, start, openGuide } = useTour();
  const [allOpen, setAllOpen] = useState(false);
  const list = listedGuides(guides, currentTour);
  return <>
    <DropdownMenu>
      <TooltipProvider><Tooltip><TooltipTrigger asChild>
        <DropdownMenuTrigger asChild><Button data-tour="help-guide" variant="ghost" size="icon" className={cn("shrink-0 rounded-full", className)} aria-label="Help guide"><CircleHelp className="size-5" /></Button></DropdownMenuTrigger>
      </TooltipTrigger><TooltipContent>Help guide</TooltipContent></Tooltip></TooltipProvider>
      <DropdownMenuContent align="end" className="w-64">
        {currentTour ? <DropdownMenuItem onSelect={() => start()}><RotateCcw className="size-4" />Show the tour for this page</DropdownMenuItem> : null}
        <DropdownMenuItem onSelect={() => setAllOpen(true)}><BookOpen className="size-4" />All help guides</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link to="/help"><CircleHelp className="size-4" />Help &amp; FAQ</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <Dialog open={allOpen} onOpenChange={setAllOpen}>
      <DialogContent className="max-h-[80dvh] overflow-y-auto rounded-xl">
        <DialogHeader><DialogTitle>All help guides</DialogTitle><DialogDescription>Choose a guide to open its page.</DialogDescription></DialogHeader>
        {list.length ? <ul className="divide-y divide-border">{list.map(t => <li key={t.id}><Button variant="ghost" className="min-h-11 w-full justify-start whitespace-normal text-left" onClick={() => { setAllOpen(false); openGuide(t.id); }}><BookOpen className="size-4 shrink-0 text-primary" />{t.name}</Button></li>)}</ul>
          : <p className="text-sm text-muted-foreground">There's no guide for this page. Visit Help &amp; FAQ for answers.</p>}
      </DialogContent>
    </Dialog>
  </>;
}