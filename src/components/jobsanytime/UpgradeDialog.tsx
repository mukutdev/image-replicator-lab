import { Link } from "@tanstack/react-router";
import { Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { money, planPrice } from "@/config/plans";

export function UpgradeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <span className="mb-2 flex size-10 items-center justify-center rounded-full bg-featured/15 text-ink"><Lock className="size-5" /></span>
          <DialogTitle>Start a monthly plan to contact</DialogTitle>
          <DialogDescription>
            Job packs don't include contacting candidates. Single Job Daily (from {money(planPrice("single_daily", "auto"))}/month) and the Recruiter plan (from {money(planPrice("recruiter", "auto"))}/month) do.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm text-foreground">
          {["Search candidates", "Contact candidates directly", "New job posts every day"].map((f) => (
            <li key={f} className="flex items-center gap-2"><Check className="size-4 text-primary" />{f}</li>
          ))}
        </ul>
        <Button asChild className="mt-2 w-full"><Link to="/employer/billing">See plans</Link></Button>
      </DialogContent>
    </Dialog>
  );
}
