import { useState } from "react";
import { Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { fmtDate, money } from "@/lib/pricing";

export interface RecurringSub { start: Date; end: Date; price: number; cancelled: boolean }

export function RecurringInfo({ title, sub, onCancel }: { title: string; sub: RecurringSub; onCancel: () => void }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {sub.cancelled ? (
        <span className="rounded-full bg-muted px-2 py-0.5 font-semibold text-muted-foreground">Cancelled · active until {fmtDate(sub.end)}</span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded-full bg-match-strong px-2 py-0.5 font-semibold text-match-strong-foreground"><Repeat className="size-3" />Recurring · Save 18%</span>
      )}
      <span className="nums">Period {fmtDate(sub.start)} – {fmtDate(sub.end)}</span>
      {!sub.cancelled ? <span className="nums">Renews {fmtDate(sub.end)} · {money(sub.price)} / 30 days</span> : null}
      {!sub.cancelled ? <Button size="sm" variant="outline" className="h-7" onClick={() => setOpen(true)}>Manage</Button> : null}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Recurring plan</SheetTitle>
            <SheetDescription>{title}</SheetDescription>
          </SheetHeader>
          <dl className="nums space-y-3 px-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Plan</dt><dd className="text-ink">JobsAnytime Recurring Plan</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Current period</dt><dd className="text-ink">{fmtDate(sub.start)} – {fmtDate(sub.end)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Next renewal</dt><dd className="text-ink">{fmtDate(sub.end)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Price</dt><dd className="text-ink">{money(sub.price)} every 30 days</dd></div>
          </dl>
          <div className="p-4"><Button variant="outline" className="w-full text-destructive" onClick={() => setConfirm(true)}>Cancel recurring plan</Button></div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel recurring plan?</AlertDialogTitle>
            <AlertDialogDescription>If you cancel, you won't be charged again. Your job stays live until {fmtDate(sub.end)}, the end of the period you already paid for.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setConfirm(false)}>Keep my plan</AlertDialogAction>
            <AlertDialogCancel className="text-destructive" onClick={() => { onCancel(); setConfirm(false); setOpen(false); }}>Cancel recurring plan</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
