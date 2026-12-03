import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatCents } from "@/lib/payments";
import { companyPricesQuery, parseCustomPrice, setCompanyPrice, type CompanyPrice } from "@/lib/admin-company-prices";

const GROUP: Record<string, string> = { post: "Job posts", pack: "Packs", plan: "Monthly plans" };

/** B5: custom prices for one employer (posts, packs, plans). Empty = list price. */
export function AdminCompanyPrices({ userId, companyId }: { userId: string | undefined; companyId: string }) {
  const [open, setOpen] = useState(false);
  const q = useQuery({ ...companyPricesQuery(userId, companyId), enabled: !!userId });
  const custom = (q.data ?? []).filter(r => r.override_cents != null).length;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="nums">{q.isLoading ? "Loading…" : q.isError ? <span className="text-destructive">{q.error instanceof Error ? q.error.message : "Couldn't load"}</span> : custom ? `${custom} custom ${custom === 1 ? "price" : "prices"}` : "List prices"}</span>
      <Button size="sm" variant="outline" className="h-7" disabled={!q.data} onClick={() => setOpen(true)}>Set prices</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Custom prices for this employer</DialogTitle>
            <DialogDescription>Leave a box empty to use the list price. Applies to their next checkout; a plan they're already on keeps its current price.</DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            {["post", "pack", "plan"].map(kind => {
              const rows = (q.data ?? []).filter(r => r.kind === kind);
              return !rows.length ? null : (
                <section key={kind}>
                  <h3 className="mb-2 text-sm font-semibold text-ink">{GROUP[kind]}</h3>
                  <div className="divide-y divide-border border-y border-border">
                    {rows.map(r => <PriceLine key={`${r.key}-${r.override_cents ?? "list"}`} row={r} userId={userId} companyId={companyId} />)}
                  </div>
                </section>
              );
            })}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Done</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PriceLine({ row, userId, companyId }: { row: CompanyPrice; userId: string | undefined; companyId: string }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(row.override_cents != null ? (row.override_cents / 100).toFixed(2) : "");
  const [pending, setPending] = useState(false);
  const parsed = parseCustomPrice(value);
  const next = parsed === "" ? null : parsed;
  const invalid = parsed === null;
  const changed = !invalid && next !== row.override_cents;
  const save = async (cents: number | null) => {
    setPending(true);
    try {
      await setCompanyPrice(companyId, row.key, cents);
      await qc.invalidateQueries({ queryKey: companyPricesQuery(userId, companyId).queryKey });
      toast.success(cents == null ? `${row.label}: back to list price` : `${row.label}: ${formatCents(cents)} for this employer`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setPending(false); }
  };
  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-medium text-ink">{row.label}</p>
        <p className="nums text-xs text-muted-foreground">List price {formatCents(row.list_cents)}{row.override_cents != null ? ` · now ${formatCents(row.override_cents)} for them` : ""}</p>
        {invalid ? <p className="text-xs text-destructive">Enter a price between $1 and $10,000.</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <label className="flex items-center gap-1 text-sm">$<Input className="w-24 tabular-nums" aria-label={`${row.label} price for this employer`} type="number" min="1" step="0.01" inputMode="decimal" placeholder={(row.list_cents / 100).toFixed(2)} value={value} onChange={e => setValue(e.target.value)} disabled={pending} aria-invalid={invalid} /></label>
        <Button size="sm" disabled={!changed} loading={pending} loadingText="Saving…" onClick={() => void save(next)}>Save</Button>
        {row.override_cents != null ? <Button size="sm" variant="ghost" disabled={pending} onClick={() => void save(null)}>Reset</Button> : null}
      </div>
    </div>
  );
}
