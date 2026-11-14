import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { shortRef } from "@/lib/payments";

/** Display-only abbreviation; copy preserves the complete support ID. */
export function PaymentReference({ id }: { id: string | null | undefined }) {
  const copy = async () => {
    if (!id) return;
    try {
      await navigator.clipboard.writeText(id);
      toast.success("Copied");
    } catch {
      toast.error("Couldn't copy. Please try again.");
    }
  };
  return <span className="inline-flex max-w-full items-center gap-1 align-middle">
    <span className="whitespace-nowrap font-mono text-xs">{shortRef(id)}</span>
    {id ? <TooltipProvider><Tooltip><TooltipTrigger asChild>
      <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 print:hidden" aria-label="Copy full ID" onClick={() => void copy()}><Copy className="size-3.5" aria-hidden /></Button>
    </TooltipTrigger><TooltipContent>Copy full ID</TooltipContent></Tooltip></TooltipProvider> : null}
  </span>;
}