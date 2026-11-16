import { Link, useRouter } from "@tanstack/react-router";
import { friendlyError } from "@/lib/db/errors";
import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TableSkeleton } from "@/components/motion/Skeletons";
import { PAGE_SIZE } from "@/lib/db/types";
import { useQueryClient } from "@tanstack/react-query";

export const ALL = "__all";

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-8" aria-label={placeholder} />
    </div>
  );
}

export function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Select value={value || ALL} onValueChange={(v) => onChange(v === ALL ? "" : v)}>
      <SelectTrigger className="w-full sm:w-44" aria-label={label}><SelectValue placeholder={label} /></SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{label}: all</SelectItem>
        {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export interface Col<T> { label: string; render: (r: T) => ReactNode; className?: string }

/** Table on desktop, stacked cards on phones. */
export function DataList<T>({ rows, cols, rowKey, loading, error, empty, actions, onOpen, openLabel = "Open details" }: {
  rows: T[]; cols: Col<T>[]; rowKey: (r: T) => string; loading?: boolean; error?: unknown; empty: string; actions?: (r: T) => ReactNode;
  /** Clicking a row (outside its buttons and links) opens its detail sheet. */
  onOpen?: (r: T) => void; openLabel?: string;
}) {
  const open = (r: T) => (e: React.MouseEvent) => { if (onOpen && !(e.target as HTMLElement).closest("a,button,input,label,[role=menuitem]")) onOpen(r); };
  const router = useRouter();
  const qc = useQueryClient();
  if (loading) return <TableSkeleton />;
  if (error) return <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error instanceof Error ? error.message : friendlyError(error, "This list couldn't be loaded. Please try again.")} <Button variant="outline" size="sm" onClick={() => { void qc.invalidateQueries({ queryKey: ["admin"] }); void router.invalidate(); }}>Retry</Button></p>;
  if (!rows.length) return <p className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted-foreground">{empty} <Link to="/admin" className="font-medium text-primary">Back to overview</Link></p>;
  return (
    <>
      <div className="hidden overflow-hidden rounded-xl border border-border bg-surface sm:block">
        <table className="w-full table-fixed break-words text-sm">
          <thead className="bg-background text-left text-xs text-muted-foreground">
            <tr>{cols.map((c) => <th key={c.label} className="px-3 py-2 font-medium">{c.label}</th>)}{actions ? <th className="px-3 py-2" /> : null}</tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={rowKey(r)} className={`align-top ${onOpen ? "cursor-pointer hover:bg-muted/50" : ""}`} onClick={open(r)}>
                {cols.map((c) => <td key={c.label} className={`px-3 py-2.5 ${c.className ?? ""}`}>{c.render(r)}</td>)}
                {actions ? <td className="px-3 py-2"><div className="flex flex-wrap justify-end gap-1.5">{actions(r)}</div></td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-2 sm:hidden">
        {rows.map((r) => (
          <li key={rowKey(r)} className={`rounded-xl border border-border bg-surface p-3 text-sm ${onOpen ? "cursor-pointer" : ""}`} onClick={open(r)}>
            <dl className="space-y-1.5">
              {cols.map((c) => (
                <div key={c.label} className="flex gap-2"><dt className="w-24 shrink-0 text-xs text-muted-foreground">{c.label}</dt><dd className="min-w-0 flex-1">{c.render(r)}</dd></div>
              ))}
            </dl>
            {actions || onOpen ? <div className="mt-2 flex flex-wrap gap-1.5">{actions?.(r)}{onOpen ? <Button size="sm" variant="ghost" className="min-h-9" onClick={() => onOpen(r)}>{openLabel}</Button> : null}</div> : null}
          </li>
        ))}
      </ul>
    </>
  );
}

export function Pager({ page, total, onPage }: { page: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
      <span className="nums">Page {page} of {pages}</span>
      <Button size="icon" variant="outline" className="size-11" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="size-4" /></Button>
      <Button size="icon" variant="outline" className="size-11" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="size-4" /></Button>
    </div>
  );
}

/** Confirm dialog with optional reason field and optional typed confirmation word. */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, loadingText, destructive, reason, reasonRequired, reasonOptions, typeWord, onConfirm, reasonMin = 1, reasonMax = 500 }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: ReactNode; confirmLabel: string; loadingText?: string;
  destructive?: boolean; reason?: string; reasonRequired?: boolean; typeWord?: string; onConfirm: (reason: string) => Promise<void>;
  reasonOptions?: string[]; reasonMin?: number; reasonMax?: number;
}) {
  const [text, setText] = useState("");
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const blocked = (reasonRequired && text.trim().length < reasonMin) || text.trim().length > reasonMax || (typeWord ? word !== typeWord : false);
  const close = (o: boolean) => { if (!busy) { onOpenChange(o); if (!o) { setText(""); setWord(""); } } };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader><DialogTitle>{title}</DialogTitle>{description ? <DialogDescription>{description}</DialogDescription> : null}</DialogHeader>
        {reasonOptions ? <div className="flex flex-wrap gap-2">{reasonOptions.map((option) => <Button key={option} type="button" variant="outline" size="sm" disabled={busy} onClick={() => setText(option)}>{option}</Button>)}</div> : null}
        {reason ? <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={reasonMax} placeholder={reason} aria-label={reason} /> : null}
        {reason && reasonRequired && reasonMin > 1 ? <p className="nums -mt-2 text-xs text-muted-foreground">{reasonMin} to {reasonMax} characters · {text.trim().length}</p> : null}
        {typeWord ? (
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Type <span className="font-semibold text-ink">{typeWord}</span> to confirm.</p>
            <Input value={word} onChange={(e) => setWord(e.target.value)} aria-label={`Type ${typeWord} to confirm`} autoComplete="off" />
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)} disabled={busy}>Cancel</Button>
          <Button variant={destructive ? "destructive" : "default"} disabled={blocked} loading={busy} loadingText={loadingText ?? "Working…"}
            onClick={async () => { setBusy(true); try { await onConfirm(text.trim()); setText(""); setWord(""); onOpenChange(false); } catch { /* caller shows toast */ } finally { setBusy(false); } }}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const fmtDate = (s: string | null | undefined) => (s ? new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—");
export const fmtDateTime = (s: string) => new Date(s).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
