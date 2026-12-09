import { useQuery } from "@tanstack/react-query";
import { Check, Rocket, Star, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { publicPricesQuery, usePricing } from "@/config/plans";
import { FREE_INCLUDES } from "@/lib/posting-choice";
import { packIncludes } from "@/lib/plans";

/**
 * Aron C28: /post-a-job shows the same 4th step ("Choose how to post") and the same live prices as /employer/jobs/new.
 * Visitors see the options here; choosing and paying happens right after sign-up, where the draft is kept.
 */
export function GuestPostingStep({ onContinue, onBack }: { onContinue: () => void; onBack: () => void }) {
  const pr = usePricing();
  const rows = useQuery(publicPricesQuery());
  const bomb = rows.data?.find((r) => r.key === "post_bomb" && r.cents >= 100);
  const money = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  // Aron Dec 9: paid options first, Advanced highlighted as the most popular, Free last (right of Bomb).
  const options = [
    { icon: Zap, name: pr.posts.standard.name || "Blast", price: pr.posts.standard.price ? money(pr.posts.standard.price) : "", lines: pr.posts.standard.includes.slice(0, 3), popular: false },
    { icon: Star, name: pr.posts.featured.name || "Advanced", price: pr.posts.featured.price ? money(pr.posts.featured.price) : "", lines: pr.posts.featured.includes.slice(0, 3), popular: true },
    ...(bomb ? [{ icon: Rocket, name: bomb.label || "Bombard", price: money(bomb.cents / 100), lines: packIncludes(rows.data, "post_bomb", []).slice(0, 3), popular: false }] : []),
    { icon: Check, name: "Free", price: "$0", lines: [...FREE_INCLUDES], popular: false },
  ];
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 sm:px-6">
      <div>
        <h2 className="text-2xl font-bold text-ink">Choose how to post</h2>
        <p className="mt-1 text-muted-foreground">Your job is saved. Create your free account to pick an option and publish it.</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {options.map(({ icon: Icon, name, price, lines, popular }) => (
          <li key={name} className={cn("flex flex-col rounded-xl border bg-surface p-5 shadow-card", popular ? "border-2 border-primary ring-4 ring-primary/10" : "border-border")}>
            {popular ? <span className="mb-2 w-fit rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">Most popular</span> : null}
            <span className="flex items-center gap-2 font-semibold text-ink"><Icon className="size-4 text-primary" aria-hidden />{name}</span>
            <span className="nums mt-2 text-2xl font-bold text-ink">{price || "—"}</span>
            <ul className="mt-3 space-y-1.5 text-sm text-foreground">
              {lines.map((l) => <li key={l} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{l}</li>)}
            </ul>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">Post packs and monthly plans are also available after sign-up.</p>
      <div className="flex flex-col gap-3 sm:flex-row-reverse sm:justify-end">
        <Button size="lg" onClick={onContinue}>Continue to publish</Button>
        <Button size="lg" variant="ghost" onClick={onBack}>Back to preview</Button>
      </div>
    </div>
  );
}
