import { useEffect, useRef, useState } from "react";
import { MapPin, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { findMarket, suggestAddresses } from "@/mocks/markets";

export function LocationField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const q = value;
  const lastInput = useRef(value);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(value);
  useEffect(() => {
    if (value !== lastInput.current) { setPicked(value); setOpen(false); }
    lastInput.current = value;
  }, [value]);
  const list = suggestAddresses(q);
  const market = picked ? findMarket(picked) : undefined;

  return (
    <div className="relative space-y-1.5">
      <Label htmlFor="job-location" className="text-sm font-medium text-ink">Job location<span className="ml-0.5 text-destructive" aria-hidden="true">*</span></Label>
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="job-location" className="pl-9" autoComplete="off" maxLength={120}
          placeholder="Type an address, city or ZIP" value={q}
          role="combobox" aria-expanded={open && list.length > 0} aria-controls="job-location-list"
          onChange={(e) => { lastInput.current = e.target.value; onChange(e.target.value); setOpen(true); setPicked(""); }}
          onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
      </div>
      {open && list.length > 0 ? (
        <ul id="job-location-list" role="listbox" className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-border bg-surface shadow-card-hover">
          {list.map((s) => (
            <li key={s} role="option" aria-selected={false}>
              <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-foreground hover:bg-background"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { lastInput.current = s; setPicked(s); setOpen(false); onChange(s); }}>
                <MapPin className="size-4 shrink-0 text-muted-foreground" />{s}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {picked ? (
        market ? (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Users className="size-3.5 text-primary" />This job will reach: <b className="font-semibold text-ink">{market.name} community</b></p>
        ) : (
          <p className="text-xs text-muted-foreground">We'll review this location and match it to the nearest community.</p>
        )
      ) : <p className="text-xs text-muted-foreground">Pick a suggestion from the list.</p>}
    </div>
  );
}
