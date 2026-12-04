import { useQuery } from "@tanstack/react-query";
import { Gift } from "lucide-react";
import { referralSettingsQuery } from "@/lib/referrals";
import { bonusError } from "@/lib/referral-storage";
import { BufferedInput } from "./BufferedField";
import { Label } from "@/components/ui/label";

export function ReferralBonusBadge({ bonus }: { bonus?: number | null | undefined }) {
  const settings = useQuery(referralSettingsQuery());
  if (!settings.data?.enabled || !bonus) return null;
  return <span className="inline-flex max-w-full items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-semibold text-ink"><Gift className="size-3 shrink-0" aria-hidden />Refer a friend: earn ${bonus.toLocaleString()} if they're hired</span>;
}
export function ReferralBonusField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const settings = useQuery(referralSettingsQuery());
  if (!settings.data?.enabled) return null;
  const error = bonusError(value, settings.data.min_bonus);
  return <div className="space-y-1.5"><Label htmlFor="referral-bonus">Referral bonus (USD)</Label><BufferedInput id="referral-bonus" type="number" inputMode="decimal" min={settings.data.min_bonus} step="0.01" value={value} onValueChange={onChange} aria-invalid={!!error} /><p className="text-xs text-muted-foreground">Paid only if you hire someone who was referred. You pay it through JobsAnytime; we pay the person who referred them after 30 days. Minimum ${settings.data.min_bonus}.</p>{error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}</div>;
}
export function ReferredByChip({ name, bonus, flagged }: { name?: string | null | undefined; bonus?: number | null | undefined; flagged?: boolean | undefined }) {
  if (!name) return null;
  return <span className="flex flex-wrap items-center gap-1.5"><span className="rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs text-ink">Referred by {name} · ${(bonus ?? 0).toLocaleString()} bonus</span>{flagged ? <span className="rounded-md bg-warning/15 px-2 py-0.5 text-xs text-ink">Flagged</span> : null}</span>;
}