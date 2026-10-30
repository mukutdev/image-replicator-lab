import { Star } from "lucide-react";

/** Not shown on the site right now. Kept so real testimonials can return later. */
export interface Testimonial { name: string; role: string; quote: string }

export function Testimonials({ items }: { items: Testimonial[] }) {
  if (!items.length) return null;
  return (
    <section className="overflow-hidden py-8 md:py-28">
      <div className="mx-auto max-w-7xl px-4 text-center sm:px-6">
        <h2 className="text-2xl font-bold leading-tight text-ink sm:text-[2.5rem]">What Employers Say</h2>
      </div>
      <div className="group relative mt-6 md:mt-12 [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)]">
        <div className="flex w-max animate-marquee gap-4 px-4 group-hover:[animation-play-state:paused]">
          {[...items, ...items].map((t, i) => (
            <figure key={i} className="flex w-[min(340px,calc(100vw-3rem))] shrink-0 flex-col rounded-2xl border border-border bg-surface p-5">
              <div className="flex gap-0.5">
                {Array.from({ length: 5 }).map((_, k) => (
                  <Star key={k} className="size-4 fill-featured text-featured" aria-hidden />
                ))}
              </div>
              <blockquote className="mt-4 flex-1 break-words text-[15px] leading-relaxed text-foreground">"{t.quote}"</blockquote>
              <figcaption className="mt-6 flex items-center gap-3 border-t border-border pt-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-ink-foreground">
                  {t.name.split(" ").map((w) => w[0]).join("")}
                </span>
                <div className="min-w-0 text-left">
                  <p className="truncate text-sm font-semibold text-ink">{t.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{t.role}</p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
