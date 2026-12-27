import { useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import { markets } from "@/mocks/markets";
import { activeCategories, categoryBySlug, useCategories } from "@/config/categories";

export { emptyFilters, type JobFilters } from "@/lib/job-filters";
import { emptyFilters, type JobFilters } from "@/lib/job-filters";

export const jobTypeOptions = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "temporary", label: "Temporary" },
  { value: "contract", label: "Contract" },
  { value: "internship", label: "Internship" },
];
export const workModeOptions = [
  { value: "onsite", label: "On-site" },
  { value: "hybrid", label: "Hybrid" },
  { value: "remote", label: "Remote" },
];
export const postedOptions = [
  { value: "any", label: "Any time" },
  { value: "1", label: "Last 24 hours" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
];
export const experienceOptions = [
  { value: "any", label: "Any level" },
  { value: "entry", label: "Entry (0–1 yrs)" },
  { value: "mid", label: "Mid (2–4 yrs)" },
  { value: "senior", label: "Senior (5+ yrs)" },
];

/** Live counts from the database; when given, mock counts are not used and unsupported filters are hidden. */
export interface FilterFacets { categories: Record<string, number>; subs: Record<string, number>; markets: Record<string, number> }

interface FilterPanelProps {
  facets?: FilterFacets | undefined;
  value: JobFilters;
  onChange: (next: JobFilters) => void;
  onClear?: () => void;
  resultCount?: number;
  className?: string;
  /** False while a keyword or filter narrows the list: global counts would not match it. */
  showCounts?: boolean;
  /** Render only the desktop sidebar or only the phone drawer button (default both). */
  part?: "aside" | "drawer";
}

type ListKey = "subs" | "locations" | "jobTypes" | "workModes";

function Group({ title, children, first }: { title: string; children: ReactNode; first?: boolean }) {
  return (
    <div>
      {first ? null : <Separator className="mb-5" />}
      <p className="text-sm font-semibold text-ink">{title}</p>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function FilterBody({ value, onChange, facets, showCounts = true }: Pick<FilterPanelProps, "value" | "onChange" | "facets" | "showCounts">) {
  const counted = !!facets && showCounts;
  useCategories();
  const toggle = (key: ListKey, v: string) => {
    const list = value[key];
    onChange({ ...value, [key]: list.includes(v) ? list.filter((x) => x !== v) : [...list, v] });
  };

  const checks = (key: ListKey, options: { value: string; label: string; count?: number | undefined }[]) => (
    <ul className="space-y-2.5">
      {options.map((o) => {
        const id = `${key}-${o.value}`;
        return (
          <li key={id} className="flex items-center gap-2.5">
            <Checkbox id={id} checked={value[key].includes(o.value)} onCheckedChange={() => toggle(key, o.value)} />
            <Label htmlFor={id} className="text-sm font-normal text-foreground">
              {o.label}
            </Label>
            {o.count !== undefined ? <span className="nums ml-auto text-xs text-muted-foreground">{o.count}</span> : null}
          </li>
        );
      })}
    </ul>
  );

  const radios = (key: "posted" | "experience", options: { value: string; label: string }[]) => (
    <RadioGroup value={value[key]} onValueChange={(v) => onChange({ ...value, [key]: v })} className="gap-2.5">
      {options.map((o) => {
        const id = `${key}-${o.value}`;
        return (
          <div key={id} className="flex items-center gap-2.5">
            <RadioGroupItem id={id} value={o.value} />
            <Label htmlFor={id} className="text-sm font-normal text-foreground">
              {o.label}
            </Label>
          </div>
        );
      })}
    </RadioGroup>
  );

  const cat = value.category ? categoryBySlug(value.category) : undefined;
  return (
    <div className="space-y-5">
      <Group title="Category" first>
        <Select
          value={value.category || "all"}
          onValueChange={(v) => onChange({ ...value, category: v === "all" ? "" : v, subs: [] })}
        >
          <SelectTrigger aria-label="Category" className="w-full">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          {/* Aron #34: open below the box (not over the header) and list only categories with open jobs. */}
          <SelectContent position="popper" side="bottom" align="start" sideOffset={4} avoidCollisions={false} className="max-h-[min(22rem,var(--radix-select-content-available-height))]">
            <SelectItem value="all">All categories</SelectItem>
            {activeCategories().filter((c) => !counted || !facets || (facets.categories[c.slug] ?? 0) > 0 || c.slug === value.category).map((c) => (
              <SelectItem key={c.slug} value={c.slug}>{counted ? `${c.name} (${facets?.categories[c.slug] ?? 0})` : c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Group>
      {cat ? (
        <Group title="Subcategory">
          {checks("subs", cat.subcategories.map((s) => ({ value: s.slug, label: s.name, count: counted && facets ? facets.subs[s.slug] ?? facets.subs[`${cat.slug}/${s.slug}`] ?? 0 : undefined })))}
        </Group>
      ) : null}
      <Group title="Location">
        <LocationChecks render={checks} selected={value.locations} facets={facets} showCounts={counted} />
        {value.locations.length ? (
          <Select
            value={String(value.distance)}
            onValueChange={(v) => onChange({ ...value, distance: Number(v) })}
          >
            <SelectTrigger aria-label="Distance" className="mt-3 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[0, 10, 30, 50].map((d) => <SelectItem key={d} value={String(d)}>{d ? `Within ${d} miles` : "This location only"}</SelectItem>)}
            </SelectContent>
          </Select>
        ) : null}
      </Group>
      {facets ? null : <Group title="Minimum salary">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Per year</span>
          <span className="nums font-semibold text-ink">
            {value.minSalary === 0 ? "Any" : `$${value.minSalary / 1000}k+`}
          </span>
        </div>
        <Slider
          className="mt-4"
          min={0}
          max={150000}
          step={5000}
          value={[value.minSalary]}
          onValueChange={([v]) => onChange({ ...value, minSalary: v ?? 0 })}
          aria-label="Minimum salary"
        />
        <div className="nums mt-2 flex justify-between text-xs text-muted-foreground">
          <span>$0</span>
          <span>$150k</span>
        </div>
      </Group>}
      <Group title="Employment type">{checks("jobTypes", jobTypeOptions)}</Group>
      <Group title="Work arrangement">{checks("workModes", workModeOptions)}</Group>
      <Group title="Date posted">{radios("posted", postedOptions)}</Group>
      <Group title="Experience level">{radios("experience", experienceOptions)}</Group>
    </div>
  );
}

export function FilterPanel({ value, onChange, onClear, resultCount, className, facets, showCounts = true, part }: FilterPanelProps) {
  const clear = () => onClear ? onClear() : onChange(emptyFilters);

  return (
    <>
      {part === "drawer" ? null : <aside className={cn("hidden rounded-2xl border border-border bg-surface p-5 lg:block", className)}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Filters</h2>
          <button type="button" onClick={clear} className="text-sm font-medium text-primary hover:text-primary-hover">
            Clear all
          </button>
        </div>
        <div className="mt-5">
          <FilterBody value={value} onChange={onChange} facets={facets} showCounts={showCounts} />
        </div>
      </aside>}

      {part === "aside" ? null : <div className="lg:hidden">
        <Drawer>
          <DrawerTrigger asChild>
            <Button variant="outline" className="h-11 gap-2">
              <SlidersHorizontal className="size-4" aria-hidden />
              Filters
            </Button>
          </DrawerTrigger>
          <DrawerContent className="max-h-[88vh]">
            <DrawerHeader className="flex flex-row items-center justify-between">
              <DrawerTitle>Filters</DrawerTitle>
              <button type="button" onClick={clear} className="text-sm font-medium text-primary">
                Clear all
              </button>
            </DrawerHeader>
            <div className="overflow-y-auto px-4 pb-4">
              <FilterBody value={value} onChange={onChange} facets={facets} showCounts={showCounts} />
            </div>
            <div className="border-t border-border p-4">
              <DrawerClose asChild>
                <Button className="w-full bg-primary text-primary-foreground hover:bg-primary-hover">
                  {resultCount === undefined ? "Show results" : `Show ${resultCount} ${resultCount === 1 ? "result" : "results"}`}
                </Button>
              </DrawerClose>
            </div>
          </DrawerContent>
        </Drawer>
      </div>}
    </>
  );
}

/** Only areas with open jobs; top 6 first, the rest behind "Show more". */
function LocationChecks({ render, selected, facets, showCounts }: { render: (key: ListKey, o: { value: string; label: string; count?: number | undefined }[]) => ReactNode; selected: string[]; facets?: FilterFacets | undefined; showCounts: boolean }) {
  const [all, setAll] = useState(false);
  const list = facets
    ? markets.map((market) => ({ market, count: facets.markets[market.slug] ?? 0 })).filter((m) => m.count > 0).sort((a, b) => b.count - a.count)
    : [];
  const top = list.slice(0, 6);
  const shown = all ? list : [...top, ...list.slice(6).filter((m) => selected.includes(m.market.slug))];
  return (
    <div>
      {render("locations", shown.map((m) => ({ value: m.market.slug, label: m.market.name, count: showCounts ? m.count : undefined })))}
      {list.length > 6 ? (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-2.5 text-sm font-semibold text-primary hover:text-primary-hover">
          {all ? "Show less" : `Show more (${list.length - 6})`}
        </button>
      ) : null}
    </div>
  );
}
