import { useState } from "react";
import { PageContainer } from "@/components/app";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronDown, Plus, Star, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/admin/AdminKit";
import { ListState, useAdminAction, useAdminId } from "@/components/admin/LiveAdmin";
import { adminCategoriesQuery, adminRpc, reorder, type AdminCategory } from "@/lib/admin-rpc";
import { categoryIcon, ICONS, loadCategories } from "@/config/categories";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { countLabel } from "@/lib/admin-display";

export const Route = createFileRoute("/admin/categories")({ head: () => pageHead("Admin · Categories", "Manage the live categories used by posting, job search and alerts."), component: Page });
type Sub = AdminCategory["subcategories"][number];
type Edit = { category?: AdminCategory; sub?: Sub; subcategory: boolean };
function Page() {
  const id = useAdminId(), qc = useQueryClient(), options = adminCategoriesQuery(id), tree = useQuery(options), action = useAdminAction();
  const [search, setSearch] = useState(""), [hidden, setHidden] = useState(false), [expanded, setExpanded] = useState<string[]>([]), [edit, setEdit] = useState<Edit | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; description: string; action: () => Promise<unknown> } | null>(null);
  const refresh = async () => { await qc.invalidateQueries({ queryKey: options.queryKey }); await qc.invalidateQueries({ queryKey: ["public", "category-tree"] }); await loadCategories(qc); };
  const run = async (fn: () => Promise<unknown>, message = "Category updated.") => { await action.run(async () => { await fn(); await refresh(); }, message); };
  const toggleVisible = (c: AdminCategory, s?: Sub) => {
    const row = s ?? c;
    const fn = () => s ? adminRpc("admin_save_subcategory", { _category_slug: c.slug, _slug: s.slug, _active: !s.active }) : adminRpc("admin_save_category", { _slug: c.slug, _active: !c.active });
    if (row.active) setConfirm({ title: `Hide ${row.name}?`, description: `It disappears from posting, search filters and alert sign-up. ${countLabel(row.jobs_live, "live job")} ${row.jobs_live === 1 ? "stays" : "stay"} online.`, action: fn });
    else void run(fn).catch(() => {});
  };
  const move = async (c: AdminCategory, direction: -1 | 1, s?: Sub) => {
    if (action.pending || !tree.data) return;
    await qc.cancelQueries({ queryKey: options.queryKey });
    const previous = qc.getQueryData(options.queryKey) ?? tree.data;
    const next = s ? previous.map(row => row.slug === c.slug ? { ...row, subcategories: reorder(row.subcategories, row.subcategories.findIndex(x => x.slug === s.slug), direction) } : row) : reorder(previous, previous.findIndex(row => row.slug === c.slug), direction);
    qc.setQueryData(options.queryKey, next);
    try { await run(() => s ? adminRpc("admin_reorder_subcategories", { _category_slug: c.slug, _slugs: next.find(x => x.slug === c.slug)?.subcategories.map(x => x.slug) ?? [] }) : adminRpc("admin_reorder_categories", { _slugs: next.map(x => x.slug) })); }
    catch { qc.setQueryData(options.queryKey, previous); }
  };
  const deleteRow = (c: AdminCategory, s?: Sub) => setConfirm({ title: `Delete ${s?.name ?? c.name}?`, description: "This cannot be undone. Items in use must be hidden instead.", action: () => adminRpc("admin_delete_category", { _slug: c.slug, ...(s ? { _sub_slug: s.slug } : {}) }) });
  const rows = (tree.data ?? []).filter(c => (hidden || c.active) && [c.name, ...c.subcategories.map(s => s.name)].some(n => n.toLowerCase().includes(search.toLowerCase())));
  return <PageContainer size="default" className="space-y-5">
    <PageHeader title="Categories" description="Changes apply right away to posting, job search filters and job alerts." />
    <div data-tour="admin-cat-tools" className="flex flex-wrap items-center gap-3"><Input className="min-w-0 basis-full sm:flex-1 sm:basis-auto" placeholder="Search categories" aria-label="Search categories" value={search} onChange={e => setSearch(e.target.value)} /><label className="flex items-center gap-2 text-sm"><Switch checked={hidden} onCheckedChange={setHidden} />Show hidden</label><Button data-tour="admin-cat-add" disabled={action.pending} onClick={() => setEdit({ subcategory: false })}><Plus className="size-4" />Add category</Button></div>
    <ListState loading={tree.isLoading} error={tree.error} retry={tree.refetch} />
    {!tree.isLoading && !tree.error && !rows.length && <p className="py-8 text-center text-muted-foreground">No categories match your search.</p>}
    <ul className="space-y-3">{rows.map(c => { const Icon = categoryIcon(c.icon), index = tree.data?.findIndex(x => x.slug === c.slug) ?? 0; return <li key={c.slug} className={cn("rounded-lg border border-border bg-surface", !c.active && "bg-muted text-muted-foreground")}>
      <div className="flex flex-wrap items-center gap-3 p-4"><Icon className="size-5 shrink-0 text-primary" /><Button variant="ghost" className="h-auto min-w-0 basis-[calc(100%-2rem)] justify-start whitespace-normal text-left sm:flex-1 sm:basis-auto" onClick={() => setExpanded(v => v.includes(c.slug) ? v.filter(x => x !== c.slug) : [...v, c.slug])}><span><span className="block font-semibold">{c.name} {!c.active && <span className="rounded bg-muted px-2 py-1 text-xs font-normal">Hidden</span>}</span><span className="block text-xs text-muted-foreground">{countLabel(c.jobs_live, "live job")} · {countLabel(c.alerts, "alert")}</span></span><ChevronDown className="size-4 shrink-0" /></Button>
      <Button data-tour="admin-cat-popular" variant="ghost" size="icon" title="Popular" aria-label={`Popular: ${c.name}`} aria-pressed={c.popular} disabled={action.pending} onClick={() => void run(() => adminRpc("admin_save_category", { _slug: c.slug, _popular: !c.popular })).catch(() => {})}><Star className={cn("size-4", c.popular && "fill-featured text-featured")} /></Button>
      <label className="flex items-center gap-2 text-xs"><Switch checked={c.active} disabled={action.pending} aria-label={`Visible: ${c.name}`} onCheckedChange={() => toggleVisible(c)} />Visible</label>
      <Button variant="ghost" size="icon" aria-label={`Move ${c.name} up`} disabled={action.pending || index === 0} onClick={() => void move(c, -1)}><ArrowUp className="size-4" /></Button><Button variant="ghost" size="icon" aria-label={`Move ${c.name} down`} disabled={action.pending || index === (tree.data?.length ?? 0) - 1} onClick={() => void move(c, 1)}><ArrowDown className="size-4" /></Button>
      <Button data-tour="admin-cat-edit" variant="outline" disabled={action.pending} onClick={() => setEdit({ category: c, subcategory: false })}>Edit</Button>{c.jobs_total === 0 && <Button variant="ghost" size="icon" aria-label={`Delete ${c.name}`} disabled={action.pending} onClick={() => deleteRow(c)}><Trash2 className="size-4" /></Button>}</div>
      {expanded.includes(c.slug) && <div className="border-t border-border p-4"><ul className="divide-y divide-border">{c.subcategories.map((s, i) => (!hidden && !s.active) ? null : <li key={s.slug} className={cn("flex flex-wrap items-center gap-2 py-3", !s.active && "text-muted-foreground")}><div className="min-w-0 flex-1"><p className="text-sm font-medium">{s.name} {!s.active && <span className="rounded bg-muted px-2 text-xs">Hidden</span>}</p><p className="text-xs text-muted-foreground">{countLabel(s.jobs_live, "live job")}</p></div><label className="flex items-center gap-2 text-xs"><Switch aria-label={`Visible: ${s.name}`} checked={s.active} disabled={action.pending} onCheckedChange={() => toggleVisible(c, s)} />Visible</label><Button size="icon" variant="ghost" aria-label={`Move ${s.name} up`} disabled={action.pending || i === 0} onClick={() => void move(c, -1, s)}><ArrowUp className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={`Move ${s.name} down`} disabled={action.pending || i === c.subcategories.length - 1} onClick={() => void move(c, 1, s)}><ArrowDown className="size-4" /></Button><Button variant="outline" disabled={action.pending} onClick={() => setEdit({ category: c, sub: s, subcategory: true })}>Edit</Button>{s.jobs_total === 0 && <Button variant="ghost" aria-label={`Delete ${s.name}`} disabled={action.pending} onClick={() => deleteRow(c, s)}><Trash2 className="size-4" />Delete</Button>}</li>)}</ul><Button variant="outline" className="mt-3" onClick={() => setEdit({ category: c, subcategory: true })}><Plus className="size-4" />Add subcategory</Button></div>}
    </li>; })}</ul>
    {edit && <Editor edit={edit} pending={action.pending} close={() => setEdit(null)} save={async args => { await run(args, "Saved."); setEdit(null); }} />}
    <ConfirmDialog open={!!confirm} onOpenChange={open => { if (!open) setConfirm(null); }} title={confirm?.title ?? "Confirm"} description={confirm?.description} confirmLabel="Confirm" onConfirm={async () => { if (confirm) await run(confirm.action); }} />
  </PageContainer>;
}
function Editor({ edit, pending, close, save }: { edit: Edit; pending: boolean; close: () => void; save: (fn: () => Promise<unknown>) => Promise<void> }) {
  const existing = edit.subcategory ? edit.sub : edit.category;
  const [name, setName] = useState(existing?.name ?? ""), [icon, setIcon] = useState(edit.category?.icon ?? "Briefcase"), [keywords, setKeywords] = useState(existing?.keywords ?? []), [keyword, setKeyword] = useState(""), [popular, setPopular] = useState(false);
  const addKeyword = () => { const next = keyword.trim(); if (next) setKeywords(v => [...new Set([...v, next])]); setKeyword(""); };
  return <Dialog open onOpenChange={o => { if (!o && !pending) close(); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{existing ? "Edit" : "Add"} {edit.subcategory ? "subcategory" : "category"}</DialogTitle><DialogDescription>{existing ? "Renaming keeps every existing job and alert in this category." : "Choose a name and keywords."}</DialogDescription></DialogHeader><label className="space-y-1 text-sm">Name<Input value={name} onChange={e => setName(e.target.value)} maxLength={120} /></label>
    {!edit.subcategory && <div><p className="mb-2 text-sm">Icon</p><div className="grid grid-cols-6 gap-1">{Object.entries(ICONS).map(([key, Icon]) => <Button key={key} size="icon" variant={icon === key ? "default" : "outline"} aria-label={key} title={key} onClick={() => setIcon(key)}><Icon className="size-5" /></Button>)}</div></div>}
    <div><p className="mb-2 text-sm">Keywords</p><div className="flex flex-wrap gap-2">{keywords.map(k => <Button key={k} variant="secondary" size="sm" onClick={() => setKeywords(v => v.filter(x => x !== k))}>{k}<X className="size-3" /></Button>)}</div><div className="mt-2 flex gap-2"><Input aria-label="Add keyword" value={keyword} onChange={e => setKeyword(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addKeyword(); } }} /><Button variant="outline" onClick={addKeyword}>Add</Button></div></div>
    {!existing && !edit.subcategory && <label className="flex items-center gap-2 text-sm"><Switch checked={popular} onCheckedChange={setPopular} />Popular</label>}
    <Button loading={pending} disabled={!name.trim()} onClick={() => { const kws = [...new Set([...keywords, ...keyword.split(",").map(k => k.trim()).filter(Boolean)])]; void save(() => edit.subcategory ? adminRpc("admin_save_subcategory", { _category_slug: edit.category?.slug ?? "", _slug: edit.sub?.slug ?? null, _name: name.trim(), _keywords: kws }) : adminRpc("admin_save_category", { _slug: edit.category?.slug ?? null, _name: name.trim(), _icon: icon, _keywords: kws, ...(!existing ? { _popular: popular } : {}) })).catch(() => {}); }}>Save</Button>
  </DialogContent></Dialog>;
}
