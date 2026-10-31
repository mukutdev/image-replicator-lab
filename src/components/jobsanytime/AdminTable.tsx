import { useMemo, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Ban, ChevronLeft, ChevronRight, Eye, MoreHorizontal, Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "./EmptyState";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { RowStatus } from "@/mocks";

export interface Column<T> { key: string; label: string; render: (row: T) => ReactNode; className?: string }
export interface RowApi<T> { update: (id: string, patch: Partial<T>) => void }
export interface RowAction<T> { label: string | ((r: T) => string); icon: LucideIcon; destructive?: boolean; show?: (r: T) => boolean; run: (r: T, api: RowApi<T>) => void }
export interface Filter<T> { key: string; label: string; options: string[]; get: (row: T) => string }

const statusStyle: Record<string, string> = {
  active: "bg-match-strong text-match-strong-foreground",
  approved: "bg-match-strong text-match-strong-foreground",
  pending: "bg-match-good text-match-good-foreground",
  flagged: "bg-featured/20 text-ink",
  blocked: "bg-destructive/10 text-destructive",
  suspended: "bg-destructive/10 text-destructive",
  deleted: "bg-muted text-muted-foreground line-through",
  removed: "bg-muted text-muted-foreground line-through",
};
export function AdminStatus({ s }: { s: string }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize", statusStyle[s] ?? "bg-muted text-muted-foreground")}>{s}</span>;
}

const PAGE = 10;

/** Dense, searchable, filterable admin table with bulk select, row actions and a detail drawer. */
export function AdminTable<T extends { id: string; status: RowStatus }>({
  rows: initial, columns, filters = [], searchText, title, subtitle, detail, noun, actions,
}: {
  actions?: RowAction<T>[] | undefined;
  rows: T[]; columns: Column<T>[]; filters?: Filter<T>[]; searchText: (r: T) => string;
  title: (r: T) => string; subtitle?: (r: T) => string; detail: (r: T) => [string, ReactNode][]; noun: string;
}) {
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [fv, setFv] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<T | null>(null);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) =>
      (!s || searchText(r).toLowerCase().includes(s)) &&
      filters.every((f) => !fv[f.key] || fv[f.key] === "all" || f.get(r) === fv[f.key]),
    );
  }, [rows, q, fv, filters, searchText]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const cur = Math.min(page, pages - 1);
  const view = filtered.slice(cur * PAGE, cur * PAGE + PAGE);
  const allOn = view.length > 0 && view.every((r) => sel.has(r.id));

  const block = (ids: string[]) => { setRows((rs) => rs.map((r) => (ids.includes(r.id) ? { ...r, status: r.status === "blocked" ? "active" : "blocked" } : r))); toast.success(`${ids.length} ${noun}${ids.length > 1 ? "s" : ""} updated`); };
  const remove = (ids: string[]) => { setRows((rs) => rs.filter((r) => !ids.includes(r.id))); setSel(new Set()); setOpen(null); toast.success(`${ids.length} ${noun}${ids.length > 1 ? "s" : ""} removed`); };
  const api: RowApi<T> = { update: (id, patch) => { setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r))); setOpen((o) => (o && o.id === id ? { ...o, ...patch } : o)); } };
  const label = (a: RowAction<T>, r: T) => (typeof a.label === "function" ? a.label(r) : a.label);
  const visible = (r: T) => (actions ?? []).filter((a) => !a.show || a.show(r));
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <div className="rounded-xl border border-border bg-surface">
      <div className="flex flex-col gap-2 border-b border-border p-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} maxLength={80} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder={`Search ${noun}s…`} className="h-9 pl-8 text-sm" aria-label={`Search ${noun}s`} />
        </div>
        <div className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <Select key={f.key} value={fv[f.key] ?? "all"} onValueChange={(v) => { setFv({ ...fv, [f.key]: v }); setPage(0); }}>
              <SelectTrigger className="h-9 w-[140px] text-sm" aria-label={f.label}>
                <SelectValue>{!fv[f.key] || fv[f.key] === "all" ? `${f.label}: All` : fv[f.key]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {f.options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
              </SelectContent>
            </Select>
          ))}
        </div>
      </div>

      {sel.size && !actions ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-primary/5 px-3 py-2 text-sm">
          <span className="nums font-medium text-ink">{sel.size} selected</span>
          <Button size="sm" variant="outline" className="h-7" onClick={() => block([...sel])}><Ban className="size-3.5" />Block</Button>
          <Button size="sm" variant="outline" className="h-7 text-destructive" onClick={() => remove([...sel])}><Trash2 className="size-3.5" />Remove</Button>
          <button className="ml-auto text-xs text-muted-foreground hover:text-ink" onClick={() => setSel(new Set())}>Clear</button>
        </div>
      ) : null}

      {view.length ? (
        <div className="relative overflow-x-auto">
          <table className="stack-table w-full min-w-[760px] text-left text-sm">
            <thead className="bg-background text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="w-10 px-3 py-2"><Checkbox checked={allOn} onCheckedChange={() => setSel((s) => { const n = new Set(s); view.forEach((r) => (allOn ? n.delete(r.id) : n.add(r.id))); return n; })} aria-label="Select page" /></th>
                {columns.map((c) => <th key={c.key} className={cn("px-3 py-2 font-semibold", c.className)}>{c.label}</th>)}
                <th className="w-10 px-3 py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {view.map((r) => (
                <tr key={r.id} onClick={() => setOpen(r)} className={cn("cursor-pointer hover:bg-background", sel.has(r.id) && "bg-primary/5")}>
                  <td className="px-3 py-2 max-md:!hidden" onClick={(e) => e.stopPropagation()}><Checkbox checked={sel.has(r.id)} onCheckedChange={() => toggle(r.id)} aria-label={`Select ${title(r)}`} /></td>
                  {columns.map((c, ci) => <td key={c.key} className={cn("px-3 py-2", c.className, ci === 0 && "stack-primary")}>{c.render(r)}</td>)}
                  <td className="px-3 py-1" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${title(r)}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
                      {actions ? (
                        <DropdownMenuContent align="end">
                          {visible(r).map((a) => (
                            <DropdownMenuItem key={label(a, r)} className={cn(a.destructive && "text-destructive focus:text-destructive")} onClick={() => (a.label === "View" ? setOpen(r) : a.run(r, api))}><a.icon className="size-4" />{label(a, r)}</DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      ) : (
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setOpen(r)}><Eye className="size-4" />View</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => toast("Editing opens in a later step")}><Pencil className="size-4" />Edit</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => block([r.id])}><Ban className="size-4" />{r.status === "blocked" ? "Unblock" : "Block"}</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => remove([r.id])}><Trash2 className="size-4" />Remove</DropdownMenuItem>
                      </DropdownMenuContent>
                      )}
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title={`No ${noun}s found`} description="Try a different search or filter." className="m-6" />
      )}

      <div className="flex items-center justify-between border-t border-border px-3 py-2 text-xs text-muted-foreground">
        <span className="nums">{filtered.length ? `${cur * PAGE + 1}–${Math.min(filtered.length, cur * PAGE + PAGE)} of ${filtered.length}` : "0 results"}</span>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="size-11" disabled={cur === 0} onClick={() => setPage(cur - 1)} aria-label="Previous page"><ChevronLeft className="size-4" /></Button>
          <span className="nums px-1">{cur + 1} / {pages}</span>
          <Button variant="ghost" size="icon" className="size-11" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} aria-label="Next page"><ChevronRight className="size-4" /></Button>
        </div>
      </div>

      <Sheet open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {open ? (
            <>
              <SheetHeader className="text-left">
                <SheetTitle>{title(open)}</SheetTitle>
                {subtitle ? <SheetDescription>{subtitle(open)}</SheetDescription> : null}
                <div><AdminStatus s={rows.find((r) => r.id === open.id)?.status ?? open.status} /></div>
              </SheetHeader>
              <dl className="divide-y divide-border px-4 text-sm">
                {detail(open).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium text-ink">{v}</dd></div>
                ))}
                <div className="flex justify-between gap-4 py-2.5"><dt className="text-muted-foreground">ID</dt><dd className="font-mono text-xs text-muted-foreground">{open.id}</dd></div>
              </dl>
              {actions ? (
                <div className="flex flex-wrap gap-2 p-4">
                  {visible(open).filter((a) => a.label !== "View").map((a) => (
                    <Button key={label(a, open)} variant="outline" size="sm" className={cn(a.destructive && "text-destructive")} onClick={() => a.run(open, api)}><a.icon className="size-4" />{label(a, open)}</Button>
                  ))}
                </div>
              ) : (
              <div className="flex gap-2 p-4">
                <Button variant="outline" className="flex-1" onClick={() => toast("Editing opens in a later step")}><Pencil className="size-4" />Edit</Button>
                <Button variant="outline" onClick={() => block([open.id])}><Ban className="size-4" />Block</Button>
                <Button variant="outline" className="text-destructive" onClick={() => remove([open.id])}><Trash2 className="size-4" />Remove</Button>
              </div>
              )}
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
