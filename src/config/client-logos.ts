import figAsset from "@/assets/fig-full.jpeg.asset.json";
import hireAsset from "@/assets/hire-partners.jpeg.asset.json";
import culinaryAsset from "@/assets/culinary-depot-full.webp.asset.json";
import maiAsset from "@/assets/mai-placement-full.webp.asset.json";
import gridpointAsset from "@/assets/gridpoint-full.webp.asset.json";

/**
 * "Employers hiring on JobsAnytime" logo strip. Files live in /public/logos/; add a file there and one line here.
 * `dark` = white artwork that needs a dark tile to be visible.
 * `fill` = artwork with its own background box: it fills the whole tile (no box inside a box).
 * `tight` = small/square artwork: less padding so it shows larger. (Aron, Dec 3 screenshots)
 */
export type ClientLogo = { file: string; dark?: boolean; url?: string; name?: string; fill?: boolean; tight?: boolean };
export const CLIENT_LOGOS: ClientLogo[] = [
  { file: "accurate-data-services.png" }, { file: "amerigroup-health.png", fill: true }, { file: "bh-photo.png" }, { file: "bhired.svg" }, { file: "culinary-depot.png", url: culinaryAsset.url },
  { file: "eisenstein-realty.png", dark: true }, { file: "elevate-career.svg", dark: true }, { file: "essek-recruiting.svg" }, { file: "fig.png", url: figAsset.url },
  { file: "gridpoint.png", url: gridpointAsset.url, dark: true }, { file: "hire-solutions.png", url: hireAsset.url, name: "Hire Partners", fill: true }, { file: "ice-breaker-recruiting.png", dark: true }, { file: "kosher-koupon.png" },
  { file: "mai-placement.png", url: maiAsset.url, dark: true, fill: true }, { file: "nevut.png", dark: true }, { file: "ritas.png" }, { file: "sparks-center.png", tight: true }, { file: "suffolk-health.png", tight: true }, { file: "yedei-chesed.png", tight: true },
  { file: "yeled-vyalda.png", name: "Yeled V'Yalda" },
];
const SPECIAL: Record<string, string> = { bh: "B&H", bhired: "BHired", ritas: "Rita's" };
/** Company name from the file name: "eisenstein-realty.png" → "Eisenstein Realty". */
export function logoAlt(file: string): string {
  const base = file.replace(/\.[a-z0-9]+$/i, "");
  return base.split(/[-_]+/).filter(Boolean).map(w => SPECIAL[w.toLowerCase()] ?? w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}
export const logoSrc = (file: string) => `/logos/${file}`;
