import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { PackOffer } from "@/lib/plans";

/** "3 posts · 5 posts · 10 posts" switch for pack cards; hidden when only one pack is offered. */
export function PackSizePicker({ packs, value, onChange }: { packs: PackOffer[]; value: string | undefined; onChange: (key: string) => void }) {
  if (packs.length < 2) return null;
  return (
    <ToggleGroup type="single" variant="outline" size="sm" value={value ?? ""} onValueChange={(v) => { if (v) onChange(v); }} aria-label="Pack size" className="flex-wrap justify-start">
      {packs.map((p) => (
        <ToggleGroupItem key={p.key} value={p.key} aria-label={p.label} className="nums data-[state=on]:border-primary data-[state=on]:bg-primary/10 data-[state=on]:text-primary">
          {p.quantity} posts
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
