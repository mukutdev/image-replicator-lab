import { useRef, useState, type ReactElement } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Explains a next-step button (Aron Dec 6: "Shortlist"). Hover shows it on desktop;
 * on phones, press and hold the button for half a second (a hold does not press the button).
 * Without text the button is returned unchanged.
 */
export function StepHint({ text, children }: { text?: string | undefined; children: ReactElement }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  if (!text) return children;
  const stop = () => { window.clearTimeout(timer.current); };
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger
          asChild
          onPointerDown={(e) => {
            if (e.pointerType !== "touch") return;
            held.current = false;
            timer.current = window.setTimeout(() => { held.current = true; setOpen(true); }, 500);
          }}
          onPointerUp={stop}
          onPointerCancel={stop}
          onPointerLeave={stop}
          onClickCapture={(e) => { if (held.current) { held.current = false; e.preventDefault(); e.stopPropagation(); } }}
          onContextMenu={(e) => { if (held.current) e.preventDefault(); }}
        >
          {children}
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-64 text-center text-xs leading-snug">{text}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
