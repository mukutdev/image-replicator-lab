import { WhatsAppIcon } from "@/components/jobsanytime/WhatsAppIcon";
import personUrl from "@/assets/hero-person.webp";
import { HERO_BADGES } from "@/lib/home-copy";
import { cn } from "@/lib/utils";

export const heroPersonUrl = personUrl;

/** Hero picture: teal arch + number-free photo, with the claims as real text badges on top. */
export function HeroArt({ className }: { className?: string }) {
  const badge = "min-w-0 rounded-lg border-2 border-primary/40 bg-surface px-3 py-3 shadow-raised sm:px-4";
  return (
    <div className={cn("relative mx-auto w-full min-w-0 max-w-xl pb-6 lg:pb-12", className)}>
      <div className="relative aspect-[3/2] w-full">
      <div className="absolute inset-x-[26%] bottom-[14%] top-[2%] rounded-t-full bg-hero-arch" aria-hidden />
      <img src={personUrl} alt="Smiling job seeker with a laptop giving a thumbs up" width={1000} height={662} fetchPriority="high" decoding="async" className="relative h-full w-full object-contain drop-shadow-2xl" />
      <div className="absolute bottom-[12%] right-0 hidden rounded-lg border-2 border-primary/40 bg-surface px-3 py-2 shadow-raised xl:block" aria-hidden>
        <p className="font-bold text-ink">New job alert</p>
        <p className="text-sm text-muted-foreground">Bookkeeper · Brooklyn</p>
      </div>
      </div>
      <div className="relative mt-3 grid grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-2 sm:gap-3">
      <div className={cn(badge, "flex items-center gap-2")}>
        <WhatsAppIcon className="size-6 shrink-0 text-whatsapp sm:size-8" />
        <p className="leading-tight"><span className="nums block text-xl font-bold text-ink sm:text-3xl">{HERO_BADGES.seekers.value}</span><span className="block text-xs text-ink sm:text-sm">{HERO_BADGES.seekers.label}</span></p>
      </div>
      <div className={badge}>
        <p className="leading-tight"><span className="nums block text-xl font-bold text-ink sm:text-3xl">{HERO_BADGES.speed.value}</span><span className="text-xs text-ink sm:text-sm">{HERO_BADGES.speed.label}</span></p>
      </div>
      </div>
    </div>
  );
}
