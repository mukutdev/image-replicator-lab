// Small WebP copies of the original PNG logos (same artwork, ~95% lighter).
import logoBlue from "@/assets/jobsanytime-logo-blue.webp";
import logoWhite from "@/assets/jobsanytime-logo-white.webp";

/**
 * JobsAnytime brand logo. `light` = blue pin/wording for light surfaces,
 * `dark` = white pin/wording for dark surfaces (sidebar, footer).
 */
export function BrandLogo({
  variant = "light",
  className = "h-8",
  eager = false,
}: {
  variant?: "light" | "dark";
  className?: string;
  /** Load right away (above-the-fold header). */
  eager?: boolean;
}) {
  return (
    <img
      src={variant === "light" ? logoBlue : logoWhite}
      alt="JobsAnytime"
      width={variant === "light" ? 282 : 285}
      height={120}
      loading={variant === "dark" && !eager ? "lazy" : "eager"}
      decoding="async"
      className={`w-auto ${className}`}
    />
  );
}
