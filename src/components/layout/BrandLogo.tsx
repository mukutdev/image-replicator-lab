import logoBlue from "@/assets/jobsanytime-logo-blue.png";
import logoWhite from "@/assets/jobsanytime-logo.png";

/**
 * JobsAnytime brand logo. `light` = blue pin/wording for light surfaces,
 * `dark` = white pin/wording for dark surfaces (sidebar, footer).
 */
export function BrandLogo({
  variant = "light",
  className = "h-8",
}: {
  variant?: "light" | "dark";
  className?: string;
}) {
  return (
    <img
      src={variant === "light" ? logoBlue : logoWhite}
      alt="JobsAnytime"
      loading={variant === "dark" ? "lazy" : "eager"}
      decoding="async"
      className={`w-auto ${className}`}
    />
  );
}
