import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { CLIENT_LOGOS, logoAlt, logoSrc, type ClientLogo } from "@/config/client-logos";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function Logo({ logo, hidden }: { logo: ClientLogo; hidden?: boolean }) {
  return (
    <li aria-hidden={hidden || undefined} className={cn("flex h-24 w-48 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border", logo.fill ? "p-0" : logo.tight ? "p-1.5" : "p-3", logo.dark ? "bg-ink" : "bg-surface")}>
      <img src={logo.url ?? logoSrc(logo.file)} alt={hidden ? "" : (logo.name ?? logoAlt(logo.file))} loading="lazy" decoding="async" className={cn("block h-full w-full", logo.fill ? "object-cover" : "object-contain")} />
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
        <Button type="button" variant="outline" size="icon" onClick={() => setPaused(p => !p)} aria-label={paused ? "Play logos" : "Pause logos"} aria-pressed={paused} title={paused ? "Play logos" : "Pause logos"} className="shrink-0 text-muted-foreground hover:text-ink motion-reduce:hidden">
          {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
        </Button>
      </div>
      <div data-paused={paused} className="logo-marquee mt-5 overflow-x-auto" tabIndex={0} role="region" aria-label="Employer logos">
        <div className="logo-marquee-track flex w-max">
          <ul className="flex shrink-0 gap-3 pr-3">{CLIENT_LOGOS.map(l => <Logo key={l.file} logo={l} />)}</ul>
          <ul aria-hidden="true" className="flex shrink-0 gap-3 pr-3">{CLIENT_LOGOS.map(l => <Logo key={`copy-${l.file}`} logo={l} hidden />)}</ul>
        </div>
      </div>
    </section>
  );
}
