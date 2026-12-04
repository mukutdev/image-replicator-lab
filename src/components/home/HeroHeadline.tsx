import type { CSSProperties } from "react";
import { HERO_WORDS } from "@/lib/home-copy";

/**
 * "Hiring Just Got Easier." — the first word is real h1 text; the other words are CSS-generated (aria-hidden)
 * so crawlers and screen readers read one sentence. Animation and width reservation live in styles.css.
 */
export function HeroHeadline({ className }: { className?: string }) {
  const [first, ...rest] = HERO_WORDS;
  return (
    <h1 className={className}>
      Hiring Just Got{" "}
      {/* Walkthrough Dec 3: words cross-fade in one spot (the old slide showed two half words mid-switch). */}
      <span className="hero-rotator">
        <span className="hero-rotator-word" style={{ "--i": 0 } as CSSProperties}><span>{first}</span></span>
        {rest.map((w, i) => <span key={w} className="hero-rotator-word" style={{ "--i": i + 1 } as CSSProperties} aria-hidden><span data-word={w} /></span>)}
      </span>
    </h1>
  );
}
