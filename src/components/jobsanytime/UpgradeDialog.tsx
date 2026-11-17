import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { findPlan, usePricing } from "@/config/plans";

export function UpgradeDialog({ open, onOpenChange, reason }: { open: boolean; onOpenChange: (v: boolean) => void; reason?: string }) {
  usePricing();
  const agency = findPlan("recruiter_agency");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{agency.name}</DialogTitle>
          <DialogDescription>
            {reason ?? "Review the plan’s included features."}
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm text-foreground">
          {agency.includes.map((f) => (
            <li key={f} className="flex items-center gap-2"><Check className="size-4 text-primary" />{f}</li>
          ))}
        </ul>
        <Button asChild className="mt-2 w-full"><Link to="/employer/billing">See plans</Link></Button>
      </DialogContent>
    </Dialog>
  );
}
