import { Link } from "@tanstack/react-router";
import { Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { currentEmployer } from "@/mocks";

export function UpgradeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <span className="mb-2 flex size-10 items-center justify-center rounded-full bg-featured/15 text-ink"><Lock className="size-5" /></span>
          <DialogTitle>Upgrade to contact</DialogTitle>
          <DialogDescription>
            You've used <span className="nums">{currentEmployer.contacts_used}</span> of <span className="nums">{currentEmployer.contacts_limit}</span> candidate contacts on the {currentEmployer.plan} plan.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm text-foreground">
          {["Unlimited candidate contacts", "Full names, phone, email and resumes", "Priority AI ranking"].map((f) => (
            <li key={f} className="flex items-center gap-2"><Check className="size-4 text-primary" />{f}</li>
          ))}
        </ul>
        <Button asChild className="mt-2 w-full"><Link to="/employer/billing">See plans</Link></Button>
      </DialogContent>
    </Dialog>
  );
}
