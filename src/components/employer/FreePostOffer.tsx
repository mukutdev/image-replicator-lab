import { useState } from "react";
import { Check, Loader2, Rocket, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { usePricing } from "@/config/plans";
import { startOfferCheckout, type FreeOffer } from "@/lib/free-offer";

const fmt = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** C27: shown once after a free post is submitted. Upgrade it to Blast or Blast + Featured at the offer price, or skip. */
export function FreePostOffer({ jobId, onSkip }: { jobId: string; onSkip: () => void }) {
  const pr = usePricing();
  const [busy, setBusy] = useState<FreeOffer | null>(null);
  const blast = pr.posts.standard;
  const offerBlast = pr.addOns.offerBlast;
  const offerBoth = pr.addOns.offerBlastFeatured;
  if (!offerBlast && !offerBoth) return null; // offer rows not loaded or switched off (price 0)

  const go = async (offer: FreeOffer) => {
    setBusy(offer);
    try { window.location.assign(await startOfferCheckout(jobId, offer, window.location.origin)); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Payment couldn't be started. Please try again."); setBusy(null); }
  };
  const includes = blast.includes.length ? blast.includes : ["Sent to our WhatsApp job network", "30 days on the website"];

  return (
    <section className="rounded-xl border border-primary/30 bg-surface p-5" aria-labelledby="free-offer-title">
      <p className="text-xs font-semibold uppercase tracking-wide text-primary">One-time offer</p>
      <h3 id="free-offer-title" className="mt-1 text-lg font-bold text-ink">Get more applicants for this job</h3>
      <p className="mt-1 text-sm text-muted-foreground">Your free post only shows on the website. Upgrade it now and we send it out to job seekers too.</p>

      {offerBlast ? (
        <div className="mt-4 rounded-lg border border-border p-4">
          <div className="flex items-center gap-2"><Rocket className="size-4 text-primary" aria-hidden /><span className="font-semibold text-ink">{blast.name || "Blast"}</span>
            <span className="ml-auto nums text-lg font-bold text-ink">{fmt(offerBlast)}</span>
            {blast.price > offerBlast ? <span className="nums text-sm text-muted-foreground line-through">{fmt(blast.price)}</span> : null}</div>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">{includes.map((t) => <li key={t} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-match-strong-foreground" aria-hidden />{t}</li>)}</ul>
          <Button className="mt-3 w-full" disabled={!!busy} onClick={() => void go("blast")}>{busy === "blast" ? <Loader2 className="size-4 animate-spin" /> : null}Upgrade to {blast.name || "Blast"} – {fmt(offerBlast)}</Button>
        </div>
      ) : null}

      {offerBoth ? (
        <div className="mt-3 rounded-lg border border-border p-4">
          <div className="flex items-center gap-2"><Star className="size-4 text-amber-500" aria-hidden /><span className="font-semibold text-ink">{blast.name || "Blast"} + Featured</span>
            <span className="ml-auto nums text-lg font-bold text-ink">{fmt(offerBoth)}</span></div>
          <p className="mt-2 text-sm text-muted-foreground">Everything in {blast.name || "Blast"}, plus your job is pinned at the top of the job list with a Featured badge.</p>
          <Button variant="outline" className="mt-3 w-full" disabled={!!busy} onClick={() => void go("blast_featured")}>{busy === "blast_featured" ? <Loader2 className="size-4 animate-spin" /> : null}Upgrade to {blast.name || "Blast"} + Featured – {fmt(offerBoth)}</Button>
        </div>
      ) : null}

      <Button variant="ghost" className="mt-3 w-full" disabled={!!busy} onClick={onSkip}>No thanks, keep it free</Button>
    </section>
  );
}
