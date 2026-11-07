import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { categoryLabel, searchCategories, useCategories } from "@/config/categories";

export interface CategoryValue { category: string; sub?: string | undefined }

interface Props {
  value?: CategoryValue | undefined;
  onChange: (v: CategoryValue) => void;
  placeholder?: string;
  id?: string;
}

/** Searchable, grouped category › subcategory picker. Full-screen sheet on phones. */
export function CategoryPicker({ value, onChange, placeholder = "Search categories, e.g. showroom", id }: Props) {
  useCategories();
  const [open, setOpen] = useState(false);
  const mobile = useIsMobile();
  const trigger = (
    <button
      id={id}
      type="button"
      onClick={() => setOpen(true)}
      className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-left text-sm"
    >
      <span className={cn("truncate", value?.category ? "text-ink" : "text-muted-foreground")}>
        {value?.category ? categoryLabel(value.category, value.sub) : "Choose a category"}
      </span>
      <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
  const pick = (v: CategoryValue) => { onChange(v); setOpen(false); };

  if (mobile) {
    return (
      <>
        {trigger}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="flex h-[100dvh] flex-col p-0">
            <SheetHeader className="border-b border-border p-4"><SheetTitle>Choose a category</SheetTitle></SheetHeader>
            <PickerList value={value} onPick={pick} placeholder={placeholder} className="flex-1" />
          </SheetContent>
        </Sheet>
      </>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] min-w-80 p-0">
        <PickerList value={value} onPick={pick} placeholder={placeholder} className="max-h-80" />
      </PopoverContent>
    </Popover>
  );
}

function PickerList({ value, onPick, placeholder, className }: { value?: CategoryValue | undefined; onPick: (v: CategoryValue) => void; placeholder: string; className?: string }) {
  useCategories();
  const [q, setQ] = useState("");
  const groups = (() => {
    const map = new Map<string, ReturnType<typeof searchCategories>>();
    for (const h of searchCategories(q)) map.set(h.category.slug, [...(map.get(h.category.slug) ?? []), h]);
    return [...map.values()];
  })();
  return (
    <div className="flex min-h-0 flex-col">
      <label className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <Search className="size-4 text-muted-foreground" aria-hidden />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label="Search categories" className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted-foreground" />
      </label>
      <div className={cn("overflow-y-auto p-1", className)}>
        {groups.length === 0 ? <p className="p-4 text-center text-sm text-muted-foreground">No category found. Try "Other".</p> : null}
        {groups.map((hits) => {
          const c = hits[0]?.category;
          if (!c) return null;
          return (
            <div key={c.slug} className="py-1">
              <p className="flex items-center gap-2 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><c.icon className="size-3.5" aria-hidden />{c.name}</p>
              {hits.map((h) => {
                const sel = value?.category === c.slug && value?.sub === h.sub?.slug;
                return (
                  <button key={h.sub?.slug} type="button" onClick={() => onPick({ category: c.slug, sub: h.sub?.slug })} className={cn("flex w-full items-center justify-between rounded-md px-2 py-2 text-left text-sm hover:bg-muted", sel && "bg-primary/5 font-medium")}>
                    <span><span className="text-muted-foreground">{c.name} › </span><span className="text-ink">{h.sub?.name}</span></span>
                    {sel ? <Check className="size-4 text-primary" aria-hidden /> : null}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
