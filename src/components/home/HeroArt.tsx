import { CheckCircle2 } from "lucide-react";
import { WhatsAppIcon } from "@/components/jobsanytime/WhatsAppIcon";
import personUrl from "@/assets/hero-person.webp";
import { HERO_BADGES, HERO_CHECKS } from "@/lib/home-copy";
import { cn } from "@/lib/utils";

export const heroPersonUrl = personUrl;

/** Hero picture: teal arch + number-free photo, with the claims as real text badges on top. */
export function HeroArt({ className }: { className?: string }) {
  const badge = "min-w-0 rounded-lg border-2 border-primary/40 bg-surface px-3 py-3 shadow-raised sm:px-4";
  return (
    <div className={cn("relative mx-auto w-full min-w-0 max-w-xl pb-6 lg:pb-12", className)}>
      <div className="relative aspect-[3/2] w-full">
      <div className="absolute inset-x-[26%] bottom-[14%] top-[2%] rounded-t-full bg-hero-arch" aria-hidden />
      {/* "10X faster hiring": small round bubble in the empty top-left corner, outside the arch (never over the face). */}
      <div className="absolute left-0 top-[3%] flex size-16 flex-col items-center justify-center rounded-full border-2 border-primary/40 bg-surface text-center shadow-raised sm:size-20">
        <span className="nums text-lg font-bold leading-none text-ink sm:text-2xl">{HERO_BADGES.speed.value}</span>
        <span className="mt-0.5 px-1 text-[9px] font-medium leading-tight text-ink sm:text-[11px]">{HERO_BADGES.speed.label}</span>
      </div>
      <img src={personUrl} alt="Smiling job seeker with a laptop giving a thumbs up" width={1000} height={662} fetchPriority="high" decoding="async" className="relative h-full w-full object-contain drop-shadow-2xl" />
      <div className="absolute bottom-[12%] right-0 hidden rounded-lg border-2 border-primary/40 bg-surface px-3 py-2 shadow-raised xl:block" aria-hidden>
        <p className="font-bold text-ink">New job alert</p>
        <p className="text-sm text-muted-foreground">Bookkeeper · Brooklyn</p>
      </div>
      </div>
      <div className="relative mt-3 space-y-2 sm:space-y-3">
      <div className={cn(badge, "flex items-center gap-2")}>
        <WhatsAppIcon className="size-6 shrink-0 text-whatsapp sm:size-8" />
        <p className="leading-tight"><span className="nums text-xl font-bold text-ink sm:text-3xl">{HERO_BADGES.seekers.value}</span> <span className="text-xs text-ink sm:text-sm">{HERO_BADGES.seekers.label}</span></p>
      </div>
      <ul className="flex flex-wrap gap-2" aria-label="What JobsAnytime does for you">
        {HERO_CHECKS.map((c) => (
          <li key={c} className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-surface px-3 py-1.5 text-xs font-semibold text-ink shadow-raised sm:text-sm">
            {c}<CheckCircle2 className="size-4 shrink-0 text-match-strong-foreground" aria-hidden />
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}
