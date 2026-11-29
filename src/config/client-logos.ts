/**
 * "Employers hiring on JobsAnytime" logo strip. Files live in /public/logos/; add a file there and one line here.
 * `dark` = white artwork that needs a dark tile to be visible.
 */
export type ClientLogo = { file: string; dark?: boolean };
export const CLIENT_LOGOS: ClientLogo[] = [
  { file: "accurate-data-services.png" }, { file: "bh-photo.png" }, { file: "bhired.svg" }, { file: "culinary-depot.png" },
  { file: "eisenstein-realty.png", dark: true }, { file: "elevate-career.svg", dark: true }, { file: "essek-recruiting.svg" }, { file: "fig.png" },
  { file: "gridpoint.png" }, { file: "hire-solutions.png" }, { file: "ice-breaker-recruiting.png", dark: true }, { file: "kosher-koupon.png" },
  { file: "mai-placement.png" }, { file: "nevut.png", dark: true }, { file: "ritas.png" }, { file: "sparks-center.png" }, { file: "yedei-chesed.png" },
];
const SPECIAL: Record<string, string> = { bh: "B&H", bhired: "BHired", ritas: "Rita's" };
/** Company name from the file name: "eisenstein-realty.png" → "Eisenstein Realty". */
export function logoAlt(file: string): string {
  const base = file.replace(/\.[a-z0-9]+$/i, "");
  return base.split(/[-_]+/).filter(Boolean).map(w => SPECIAL[w.toLowerCase()] ?? w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}
export const logoSrc = (file: string) => `/logos/${file}`;
