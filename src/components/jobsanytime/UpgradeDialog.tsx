import { Link } from "@tanstack/react-router";
import { Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { findPlan, money, usePricing } from "@/config/plans";

export function UpgradeDialog({ open, onOpenChange, reason }: { open: boolean; onOpenChange: (v: boolean) => void; reason?: string }) {
  usePricing();
  const agency = findPlan("recruiter_agency");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <span className="mb-2 flex size-10 items-center justify-center rounded-full bg-featured/15 text-ink"><Lock className="size-5" /></span>
          <DialogTitle>Upgrade to {agency.name} to contact</DialogTitle>
          <DialogDescription>
            {reason ?? <>Searching and contacting candidates is included only with {agency.name} ({money(agency.price)}/month).</>}
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm text-foreground">
          {["Search candidates", "Contact candidates directly", "Priority placement"].map((f) => (
            <li key={f} className="flex items-center gap-2"><Check className="size-4 text-primary" />{f}</li>
          ))}
        </ul>
        <Button asChild className="mt-2 w-full"><Link to="/employer/billing">See plans</Link></Button>
      </DialogContent>
    </Dialog>
  );
}
