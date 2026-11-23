import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WhoChoiceList } from "@/components/home/WhoChoiceList";
import { markWhoSeen } from "@/lib/who-popup";

/** Lazy-loaded once the visitor scrolls halfway down the homepage. Closing or choosing stores ja_who_v1. */
export default function WhoAreYouDialog({ onClose }: { onClose: () => void }) {
  const close = () => { markWhoSeen(); onClose(); };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="max-w-md rounded-2xl p-5 sm:p-6 [&>button:last-child]:size-11 [&>button:last-child]:right-2 [&>button:last-child]:top-2 [&>button:last-child]:flex [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child_svg]:size-5">
        <DialogTitle className="pr-10 text-xl font-bold text-ink">Who are you?</DialogTitle>
        <DialogDescription className="text-base text-muted-foreground">To better assist you, please tell us if you&apos;re:</DialogDescription>
        <div className="mt-2"><WhoChoiceList variant="list" onChosen={onClose} /></div>
      </DialogContent>
    </Dialog>
  );
}
