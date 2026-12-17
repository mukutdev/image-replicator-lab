import { CheckCircle2 } from "lucide-react";
import { WhatsAppIcon } from "@/components/jobsanytime/WhatsAppIcon";
import personUrl from "@/assets/hero-person.webp";
import { HERO_BADGES, HERO_CHECKS } from "@/lib/home-copy";
import { cn } from "@/lib/utils";

export const heroPersonUrl = personUrl;

/** Hero picture: teal arch + number-free photo, with the claims as real text badges on top. */
export function HeroArt({ className }: { className?: string }) {
  // Aron Dec 7: no separate block under the picture (less scrolling). The person fills the middle ~27-74%
  // of the image, so the claims sit in the empty side columns: 10X + 30,000+ on the left, checks on the right.
  return (
    <div className={cn("relative mx-auto w-full min-w-0 max-w-xl pb-2 lg:pb-12", className)}>
      <div className="relative aspect-[3/2] w-full">
      <div className="absolute inset-x-[26%] bottom-[14%] top-[2%] rounded-t-full bg-hero-arch" aria-hidden />
      <img src={personUrl} alt="Smiling job seeker wearing a kippah, holding a laptop and giving a thumbs up" width={1000} height={662} fetchPriority="high" decoding="async" className="relative h-full w-full object-contain drop-shadow-2xl" />
      <div className="absolute inset-y-[3%] left-0 flex w-[25%] flex-col items-start justify-between">
        <div className="flex size-14 flex-col items-center justify-center rounded-full border-2 border-primary/40 bg-surface text-center shadow-raised sm:size-20">
          <span className="nums text-base font-bold leading-none text-ink sm:text-2xl">{HERO_BADGES.speed.value}</span>
          <span className="mt-0.5 px-1 text-[8px] font-medium leading-tight text-ink sm:text-[11px]">{HERO_BADGES.speed.label}</span>
        </div>
        <div className="w-full rounded-lg border-2 border-primary/40 bg-surface p-1.5 shadow-raised sm:p-2.5">
          <WhatsAppIcon className="size-4 text-whatsapp sm:size-6" />
          <p className="nums mt-0.5 whitespace-nowrap text-sm font-bold leading-none text-ink sm:text-xl">{HERO_BADGES.seekers.value}</p>
          <p className="mt-0.5 text-[9px] leading-tight text-ink sm:text-xs">{HERO_BADGES.seekers.label}</p>
        </div>
      </div>
      <ul className="absolute inset-y-[3%] right-0 flex w-[25%] flex-col items-end justify-center gap-1.5 sm:gap-2.5" aria-label="What JobsAnytime does for you">
        {HERO_CHECKS.map((c) => (
          <li key={c} className="flex w-full items-center gap-1 rounded-lg border border-primary/30 bg-surface px-1.5 py-1 text-[9px] font-semibold leading-tight text-ink shadow-raised sm:gap-1.5 sm:px-2.5 sm:py-1.5 sm:text-sm">
            <CheckCircle2 className="size-3 shrink-0 text-match-strong-foreground sm:size-4" aria-hidden /><span className="min-w-0">{c}</span>
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}
