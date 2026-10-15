import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Star, Tag } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { pageHead } from "@/lib/seo";
import { jobs } from "@/mocks";
import type { Category } from "@/config/categories";
import { logAction } from "@/lib/audit-log";
import {
  addCategory, addSubcategory, moveCategory, otherDescriptions, promoteOther, sortedAll,
  updateCategory, updateSubcategory, useCategoryVersion,
} from "@/lib/category-admin";

export const Route = createFileRoute("/admin/categories")({
  head: () => pageHead("Admin · Categories", "Add, rename, reorder, hide and feature job categories and subcategories."),
  component: AdminCategories,
});

const kwList = (s: string) => s.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean);

function AdminCategories() {
  useCategoryVersion();
  const all = sortedAll();
  const popularCount = all.filter((c) => c.popular && c.active).length;
  const [newName, setNewName] = useState("");
  const [promoteTo, setPromoteTo] = useState<Record<string, string>>({});

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Categories" description="One list used by the whole site. Hiding never deletes jobs, and links stay the same after a rename." />

      <section className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center">
        <Input placeholder="New category name" value={newName} maxLength={60} onChange={(e) => setNewName(e.target.value)} />
        <Button onClick={() => {
          if (addCategory(newName.trim(), Tag)) { logAction("Added category", "Content", newName.trim()); toast.success(`Added ${newName.trim()}`); setNewName(""); }
          else toast.error("Enter a new, unique name");
        }}><Plus className="size-4" />Add category</Button>
      </section>

      <p className="nums text-sm text-muted-foreground">{popularCount} of 12 popular slots used · {all.length} categories</p>

      <ul className="space-y-2">
        {all.map((c, i) => (
          <CategoryRow key={c.id} c={c} first={i === 0} last={i === all.length - 1} popularFull={popularCount >= 12} />
        ))}
      </ul>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold text-ink">"Other" descriptions</h2>
        <p className="mt-1 text-sm text-muted-foreground">What employers typed when no category fit. Promote common ones into a subcategory.</p>
        <ul className="mt-4 divide-y divide-border">
          {otherDescriptions.map((o) => (
            <li key={o.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
              <div className="flex-1"><p className="font-medium text-ink">{o.text}</p><p className="nums text-xs text-muted-foreground">{o.count} jobs</p></div>
              {o.promoted ? <span className="text-sm text-success">Promoted to {o.promoted}</span> : (
                <div className="flex gap-2">
                  <select aria-label="Promote into category" value={promoteTo[o.id] ?? ""} onChange={(e) => setPromoteTo({ ...promoteTo, [o.id]: e.target.value })} className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm sm:w-56">
                    <option value="">Choose category…</option>
                    {all.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <Button size="sm" variant="outline" disabled={!promoteTo[o.id]} onClick={() => {
                    if (promoteOther(o.id, promoteTo[o.id]!)) { logAction("Promoted Other description", "Content", o.text); toast.success(`"${o.text}" is now a subcategory`); }
                    else toast.error("That subcategory already exists");
                  }}>Promote</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function CategoryRow({ c, first, last, popularFull }: { c: Category; first: boolean; last: boolean; popularFull: boolean }) {
  const [name, setName] = useState(c.name);
  const [kw, setKw] = useState(c.keywords.join(", "));
  const [newSub, setNewSub] = useState("");
  const count = jobs.filter((j) => j.category === c.slug).length;
  return (
    <li className={cn("rounded-xl border border-border bg-surface", !c.active && "opacity-60")}>
      <Collapsible>
        <div className="flex flex-wrap items-center gap-2 p-3">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary"><c.icon className="size-4" aria-hidden /></span>
          <CollapsibleTrigger className="min-w-0 flex-1 text-left">
            <p className="truncate font-semibold text-ink">{c.name}</p>
            <p className="nums text-xs text-muted-foreground">/{c.slug} · {c.subcategories.length} subcategories · {count} jobs{c.active ? "" : " · Hidden"}</p>
          </CollapsibleTrigger>
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" aria-label="Move up" disabled={first} onClick={() => moveCategory(c.id, -1)}><ArrowUp className="size-4" /></Button>
            <Button size="icon" variant="ghost" aria-label="Move down" disabled={last} onClick={() => moveCategory(c.id, 1)}><ArrowDown className="size-4" /></Button>
            <Button size="icon" variant="ghost" aria-label={c.popular ? "Remove from popular" : "Mark popular"} disabled={!c.popular && popularFull}
              onClick={() => updateCategory(c.id, { popular: !c.popular })}><Star className={cn("size-4", c.popular && "fill-featured text-featured")} /></Button>
            <Button size="icon" variant="ghost" aria-label={c.active ? "Hide" : "Show"} onClick={() => { updateCategory(c.id, { active: !c.active }); logAction(c.active ? "Showed category" : "Hid category", "Content", c.name); }}>
              {c.active ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
            </Button>
          </div>
        </div>
        <CollapsibleContent className="space-y-4 border-t border-border p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">Name</span><Input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== c.name && (updateCategory(c.id, { name: name.trim() }), logAction("Renamed category", "Content", name.trim()))} /></label>
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">Keywords (comma separated)</span><Input value={kw} onChange={(e) => setKw(e.target.value)} onBlur={() => updateCategory(c.id, { keywords: kwList(kw) })} /></label>
          </div>
          <ul className="space-y-2">
            {c.subcategories.map((s) => <SubRow key={s.id} catId={c.id} sub={s} />)}
          </ul>
          <div className="flex gap-2">
            <Input placeholder="New subcategory" value={newSub} maxLength={60} onChange={(e) => setNewSub(e.target.value)} />
            <Button variant="outline" onClick={() => { if (addSubcategory(c.id, newSub.trim())) { toast.success("Subcategory added"); setNewSub(""); } else toast.error("Enter a new, unique name"); }}>Add</Button>
          </div>
          <label className="flex items-center gap-2 text-sm text-muted-foreground"><Switch checked={c.active} onCheckedChange={(v) => updateCategory(c.id, { active: v })} />Visible on the site (hiding keeps all jobs)</label>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

function SubRow({ catId, sub }: { catId: string; sub: Category["subcategories"][number] }) {
  const [name, setName] = useState(sub.name);
  const [kw, setKw] = useState(sub.keywords.join(", "));
  const count = jobs.filter((j) => j.subcategory === sub.slug).length;
  return (
    <li className="grid gap-2 rounded-lg bg-background p-3 sm:grid-cols-[1fr_2fr_auto] sm:items-center">
      <Input aria-label="Subcategory name" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && updateSubcategory(catId, sub.id, { name: name.trim() })} />
      <Input aria-label="Keywords" value={kw} onChange={(e) => setKw(e.target.value)} onBlur={() => updateSubcategory(catId, sub.id, { keywords: kwList(kw) })} />
      <span className="nums text-xs text-muted-foreground">{count} jobs</span>
    </li>
  );
}
