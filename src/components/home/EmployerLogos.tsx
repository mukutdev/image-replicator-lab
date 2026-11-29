import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { CLIENT_LOGOS, logoAlt, logoSrc, type ClientLogo } from "@/config/client-logos";
import { cn } from "@/lib/utils";

function Logo({ logo, hidden }: { logo: ClientLogo; hidden?: boolean }) {
  return (
    <li aria-hidden={hidden || undefined} className={cn("flex h-16 w-36 shrink-0 items-center justify-center rounded-xl border border-border px-4", logo.dark ? "bg-ink" : "bg-surface")}>
      <img src={logoSrc(logo.file)} alt={hidden ? "" : logoAlt(logo.file)} loading="lazy" decoding="async" className="h-11 w-auto max-w-full object-contain" />
    </li>
  );
}

/** Full-colour logos in a continuous carousel on every screen size, with a pause button. */
export function EmployerLogos() {
  const [paused, setPaused] = useState(false);
  return (
    <section aria-labelledby="logos-heading" className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 md:pb-16">
      <div className="flex items-center justify-center gap-2">
        <h2 id="logos-heading" className="text-center text-xl font-bold text-ink sm:text-2xl">Employers hiring on JobsAnytime</h2>
        <button type="button" onClick={() => setPaused(p => !p)} aria-label={paused ? "Play logos" : "Pause logos"} className="inline-flex size-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-ink motion-reduce:hidden">
          {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
        </button>
      </div>
      <div data-paused={paused} className="logo-marquee mt-5 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
        <ul className="logo-marquee-track flex w-max gap-3">
          {CLIENT_LOGOS.map(l => <Logo key={l.file} logo={l} />)}
          {CLIENT_LOGOS.map(l => <Logo key={`copy-${l.file}`} logo={l} hidden />)}
        </ul>
      </div>
    </section>
  );
}
