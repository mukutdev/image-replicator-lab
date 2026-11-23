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
      <span className="hero-rotator">
        <span className="hero-rotator-track">
          <span className="hero-rotator-word"><span>{first}</span></span>
          {rest.map((w) => <span key={w} className="hero-rotator-word" aria-hidden><span data-word={w} /></span>)}
          {/* Copy of the first word so the loop wraps without a jump. */}
          <span className="hero-rotator-word" aria-hidden><span data-word={first} /></span>
        </span>
      </span>
    </h1>
  );
}
