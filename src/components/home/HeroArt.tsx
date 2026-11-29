import { MessageCircle } from "lucide-react";
import personUrl from "@/assets/hero-person.webp";
import { HERO_BADGES } from "@/lib/home-copy";
import { cn } from "@/lib/utils";

export const heroPersonUrl = personUrl;

/** Hero picture: teal arch + number-free photo, with the claims as real text badges on top. */
export function HeroArt({ className }: { className?: string }) {
  const badge = "absolute rounded-2xl border-2 border-primary/40 bg-surface px-3 py-2 shadow-raised sm:px-4 sm:py-3";
  return (
    <div className={cn("relative mx-auto aspect-[3/2] w-full max-w-xl", className)}>
      <div className="absolute inset-x-[26%] bottom-[14%] top-[2%] rounded-t-full bg-hero-arch" aria-hidden />
      <img src={personUrl} alt="Smiling job seeker with a laptop giving a thumbs up" width={1000} height={662} fetchPriority="high" decoding="async" className="relative h-full w-full object-contain drop-shadow-2xl" />
      <div className={cn(badge, "left-0 top-[10%] flex items-center gap-2")}>
        <MessageCircle className="size-7 shrink-0 text-whatsapp sm:size-9" aria-hidden />
        <p className="leading-tight"><span className="nums block text-xl font-bold text-ink sm:text-3xl">{HERO_BADGES.seekers.value}</span><span className="text-xs text-ink sm:text-sm">{HERO_BADGES.seekers.label}</span></p>
      </div>
      <div className={cn(badge, "bottom-[16%] left-0")}>
        <p className="leading-tight"><span className="nums block text-xl font-bold text-ink sm:text-3xl">{HERO_BADGES.speed.value}</span><span className="text-xs text-ink sm:text-sm">{HERO_BADGES.speed.label}</span></p>
      </div>
      <div className={cn(badge, "right-0 top-[50%] hidden sm:block")} aria-hidden>
        <p className="font-bold text-ink">New job alert</p>
        <p className="text-sm text-muted-foreground">Bookkeeper · Brooklyn</p>
      </div>
    </div>
  );
}
