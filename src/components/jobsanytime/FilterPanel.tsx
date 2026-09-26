import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import { jobCategories, jobCities, jobTypeLabels, workModeLabels } from "@/mocks";

export interface FilterGroup {
  id: string;
  label: string;
  options: string[];
}

export const defaultFilterGroups: FilterGroup[] = [
  { id: "category", label: "Category", options: jobCategories },
  { id: "location", label: "Location", options: jobCities },
  { id: "job_type", label: "Job type", options: Object.values(jobTypeLabels) },
  { id: "work_mode", label: "Work setting", options: Object.values(workModeLabels) },
];

interface FilterPanelProps {
  groups?: FilterGroup[];
  className?: string;
}

function FilterList({ groups }: { groups: FilterGroup[] }) {
  return (
    <div className="space-y-6">
      {groups.map((group, index) => (
        <div key={group.id}>
          {index > 0 ? <Separator className="mb-6" /> : null}
          <p className="text-sm font-semibold text-ink">{group.label}</p>
          <ul className="mt-3 space-y-2">
            {group.options.map((option) => {
              const id = `${group.id}-${option}`;
              return (
                <li key={id} className="flex items-center gap-2">
                  <Checkbox id={id} />
                  <Label htmlFor={id} className="text-sm font-normal text-foreground">
                    {option}
                  </Label>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function FilterPanel({ groups = defaultFilterGroups, className }: FilterPanelProps) {
  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden rounded-xl border border-border bg-surface p-6 lg:block",
          className,
        )}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Filters</h2>
          <button type="button" className="text-sm font-medium text-primary hover:text-primary-hover">
            Clear
          </button>
        </div>
        <div className="mt-6">
          <FilterList groups={groups} />
        </div>
      </aside>

      {/* Mobile drawer */}
      <div className="lg:hidden">
        <Drawer>
          <DrawerTrigger asChild>
            <Button variant="outline" className="w-full justify-center gap-2">
              <SlidersHorizontal className="size-5" aria-hidden />
              Filters
            </Button>
          </DrawerTrigger>
          <DrawerContent className="max-h-[85vh]">
            <DrawerHeader>
              <DrawerTitle>Filters</DrawerTitle>
            </DrawerHeader>
            <div className="overflow-y-auto px-4 pb-4">
              <FilterList groups={groups} />
            </div>
            <div className="border-t border-border p-4">
              <DrawerClose asChild>
                <Button className="w-full bg-primary text-primary-foreground hover:bg-primary-hover">
                  Show results
                </Button>
              </DrawerClose>
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    </>
  );
}
