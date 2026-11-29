import { CLIENT_LOGOS, logoAlt, logoSrc, type ClientLogo } from "@/config/client-logos";
import { cn } from "@/lib/utils";

function Logo({ logo, hidden }: { logo: ClientLogo; hidden?: boolean }) {
  return (
    <li aria-hidden={hidden || undefined} className={cn("flex h-16 w-36 shrink-0 items-center justify-center rounded-xl border border-border px-4", logo.dark ? "bg-ink" : "bg-surface")}>
      <img src={logoSrc(logo.file)} alt={hidden ? "" : logoAlt(logo.file)} loading="lazy" decoding="async" className="logo-gray h-11 w-auto max-w-full object-contain" />
    </li>
  );
}

/** Grayscale logos (full colour on hover); auto-scrolls on phones, wraps on wider screens. */
export function EmployerLogos() {
  return (
    <section aria-labelledby="logos-heading" className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 md:pb-16">
      <h2 id="logos-heading" className="text-center text-xl font-bold text-ink sm:text-2xl">Employers hiring on JobsAnytime</h2>
      <div className="logo-marquee mt-5 overflow-hidden md:overflow-visible">
        <ul className="logo-marquee-track flex w-max gap-3 md:w-auto md:flex-wrap md:justify-center">
          {CLIENT_LOGOS.map(l => <Logo key={l.file} logo={l} />)}
          {CLIENT_LOGOS.map(l => <Logo key={`copy-${l.file}`} logo={l} hidden />)}
        </ul>
      </div>
    </section>
  );
}
