import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { formatCents } from "@/lib/payments";
import { creditBlocked, limitCents, shortMoney } from "@/lib/credits";
import { pooledUsageText, type JobPrescreen } from "@/lib/prescreen";

/** Allowance progress, extra-interview credit and per-job spending limit (AI mode on paid posts). */
export function ScreeningUsage({ jobId, p }: { jobId: string; p: JobPrescreen }) {
  const qc = useQueryClient();
  const initialLimit = p.extra_limit_cents ?? null;
  const [limited, setLimited] = useState(initialLimit !== null);
  const [dollars, setDollars] = useState(initialLimit !== null ? (initialLimit / 100).toFixed(2) : "");
  const cents = limited ? limitCents(dollars) : null;
  const invalid = limited && cents === null;
  const changed = cents !== initialLimit;
  const save = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("employer_set_prescreen_limit", { _job_id: jobId, _limit_cents: cents as number });
      if (error) throw new Error(error.message);
      const d = data as { ok?: boolean; message?: string } | null;
      if (d?.ok === false) throw new Error(d.message ?? "Could not save the limit.");
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["employer", "prescreen"] }); toast.success("Spending limit saved"); },
    onError: (e) => toast.error(e.message),
  });
  const pct = p.allowance ? Math.min(100, Math.round((p.used / p.allowance) * 100)) : 0;
  const addCredit = <Link to="/employer/billing" className="font-medium text-primary hover:underline">Add credit</Link>;
  return (
    <div className="space-y-4 rounded-lg border border-border bg-background p-4">
      <div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={p.allowance} aria-valuenow={p.used} aria-label="Included interviews used">
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        <p className="nums mt-2 text-sm text-ink">{pooledUsageText(p) ?? `${p.used} of ${p.allowance} included interviews used`}</p>
        <p className="mt-1 text-xs text-muted-foreground">After that: {shortMoney(p.price_voice_cents ?? 0)} voice / {shortMoney(p.price_video_cents ?? 0)} video from your interview credit · Balance {formatCents(p.balance_cents ?? 0)} · {addCredit}</p>
      </div>
      {creditBlocked(p) ? (
        <div role="alert" className="flex flex-col gap-3 rounded-lg border border-featured/40 bg-featured/10 p-3 text-sm text-ink sm:flex-row sm:items-center sm:justify-between">
          <p className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />New candidates can't start the interview right now. Add credit to keep interviewing.</p>
          <Button asChild size="sm" className="min-h-11"><Link to="/employer/billing">Add credit</Link></Button>
        </div>
      ) : null}
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink">Limit extra spending for this job</legend>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name={`limit-${jobId}`} checked={!limited} onChange={() => setLimited(false)} className="size-4 accent-primary" />No limit</label>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name={`limit-${jobId}`} checked={limited} onChange={() => setLimited(true)} className="size-4 accent-primary" />Up to $</label>
          <Label htmlFor={`limit-amount-${jobId}`} className="sr-only">Limit in dollars</Label>
          <Input id={`limit-amount-${jobId}`} type="number" min="0" step="0.01" inputMode="decimal" className="w-32 tabular-nums" value={dollars} disabled={!limited} onChange={e => setDollars(e.target.value)} />
          <Button size="sm" variant="outline" className="min-h-11" disabled={!changed || invalid} loading={save.isPending} onClick={() => save.mutate()}>Save limit</Button>
        </div>
        {invalid ? <p className="text-xs text-destructive">Enter an amount, for example 20.</p> : null}
        <p className="nums text-xs text-muted-foreground">Spent so far on extra interviews: {formatCents(p.extra_spent_cents ?? 0)}</p>
      </fieldset>
    </div>
  );
}
