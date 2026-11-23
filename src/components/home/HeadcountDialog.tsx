import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { HEADCOUNT_CHOICES } from "@/lib/hiring-path";

/** Optional one-tap question before the job form. Esc, X and Skip all mean "skip". Lazy-loaded. */
export default function HeadcountDialog({ onDone }: { onDone: (n: number | null) => void }) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onDone(null); }}>
      <DialogContent className="max-w-md rounded-2xl p-5 sm:p-6 [&>button:last-child]:right-2 [&>button:last-child]:top-2 [&>button:last-child]:flex [&>button:last-child]:size-11 [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child_svg]:size-5">
        <DialogTitle className="pr-10 text-xl font-bold text-ink">How many employees do you currently need?</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">Optional. One tap, then you'll go straight to your job post.</DialogDescription>
        <div role="group" aria-label="Number of employees" className="grid grid-cols-5 gap-2">
          {HEADCOUNT_CHOICES.map((n) => (
            <Button key={n} type="button" variant="outline" className="nums h-14 rounded-xl text-lg font-semibold" onClick={() => onDone(n)}>{n}</Button>
          ))}
        </div>
        <Button type="button" variant="ghost" className="h-12 w-full text-base" onClick={() => onDone(null)}>Skip</Button>
      </DialogContent>
    </Dialog>
  );
}
