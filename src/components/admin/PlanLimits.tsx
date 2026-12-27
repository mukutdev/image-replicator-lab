import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ListState, useAdminAction } from "@/components/admin/LiveAdmin";
import { adminRpc } from "@/lib/admin-rpc";
import { loadPrices } from "@/config/plans";
import { supabase } from "@/integrations/supabase/client";
import { packageRpc, planAccessSchema } from "@/lib/package-access";

const planSchema = z.object({
  key: z.string(), label: z.string(), max_active_posts: z.number().nullable().default(null), interviews_included: z.number().default(0),
  voice_free: z.boolean().default(false), whatsapp_jobs_per_day: z.number().nullable().default(null), candidate_search: z.boolean().default(false),
  features: z.array(z.string()).nullable().transform((v) => v ?? []),
  trial_days: z.number().default(0), verified_only: z.boolean().default(false),
});
export type AdminPlan = z.infer<typeof planSchema>;
const schema = z.object({ plans: z.array(planSchema).default([]), search_for_paid_posts: z.boolean().default(false) });
export const adminPlansQuery = (userId: string) => ({ queryKey: ["admin", "plans", userId], enabled: !!userId, queryFn: async () => {
  const [raw, access] = await Promise.all([adminRpc("admin_plans"), supabase.from("plans").select("key,trial_days,verified_only")]);
  if (access.error) throw new Error(access.error.message);
  const parsed = schema.parse(raw);
  return { ...parsed, plans: parsed.plans.map(p => ({ ...p, ...access.data?.find(a => a.key === p.key) })) };
} });

/** Empty → null (unlimited / none); otherwise a whole number ≥ 0, or undefined when invalid. */
export function optionalCount(v: string): number | null | undefined {
  const t = v.trim();
  if (!t) return null;
  return /^\d+$/.test(t) ? Number(t) : undefined;
}
export const featureLines = (v: string) => v.split("\n").map((l) => l.trim()).filter(Boolean);

export function PlanLimits({ userId }: { userId: string }) {
  const q = useQuery(adminPlansQuery(userId));
  const qc = useQueryClient();
  const action = useAdminAction();
  return (
    <section>
      <h2 className="mb-3 font-semibold text-ink">Plan limits</h2>
      <ListState loading={q.isLoading} error={q.error} retry={q.refetch} />
      {q.data ? (
        <div className="space-y-4">
          <label className="flex items-start gap-3 rounded-lg border border-border bg-surface p-4 text-sm">
            <Switch checked={q.data.search_for_paid_posts} disabled={action.pending} onCheckedChange={(v) => void action.run(async () => { await adminRpc("admin_set_search_access", { _paid_posts: v }); await qc.invalidateQueries({ queryKey: ["admin", "plans"] }); }, "Match allowance saved.").catch(() => {})} />
            <span>
              <span className="block font-medium">Show 25 matches instead of 5 on free posts for companies with a paid post in the last 90 days</span>
              <span className="mt-1 block text-muted-foreground">This switch only increases free-post matches from 5 to 25 for those companies. Contact allowances are set separately by the server.</span>
            </span>
          </label>
          <div className="divide-y divide-border border-y border-border">{q.data.plans.map((p) => <PlanForm key={JSON.stringify(p)} plan={p} />)}</div>
          {!q.data.plans.length ? <p className="text-sm text-muted-foreground">No plans are configured.</p> : null}
        </div>
      ) : null}
    </section>
  );
}

function PlanForm({ plan }: { plan: AdminPlan }) {
  const qc = useQueryClient();
  const action = useAdminAction();
  const [maxPosts, setMaxPosts] = useState(plan.max_active_posts == null ? "" : String(plan.max_active_posts));
  const [interviews, setInterviews] = useState(String(plan.interviews_included));
  const [voiceFree, setVoiceFree] = useState(plan.voice_free);
  const [whatsapp, setWhatsapp] = useState(plan.whatsapp_jobs_per_day == null ? "" : String(plan.whatsapp_jobs_per_day));
  const [search, setSearch] = useState(plan.candidate_search);
  const [features, setFeatures] = useState(plan.features.join("\n"));
  const [trialDays, setTrialDays] = useState(String(plan.trial_days));
  const [verifiedOnly, setVerifiedOnly] = useState(plan.verified_only);
  // Aron #58: Save stays off until something changes.
  const changed = maxPosts !== (plan.max_active_posts == null ? "" : String(plan.max_active_posts)) || interviews !== String(plan.interviews_included)
    || voiceFree !== plan.voice_free || whatsapp !== (plan.whatsapp_jobs_per_day == null ? "" : String(plan.whatsapp_jobs_per_day))
    || search !== plan.candidate_search || features !== plan.features.join("\n") || trialDays !== String(plan.trial_days) || verifiedOnly !== plan.verified_only;
  const accessValid = planAccessSchema.safeParse({ trial_days: Number(trialDays), verified_only: verifiedOnly }).success && trialDays.trim() !== "";
  const max = optionalCount(maxPosts), wa = optionalCount(whatsapp), iv = optionalCount(interviews), lines = featureLines(features);
  const errors = [max === undefined && "Active posts must be a whole number or empty.", wa === undefined && "WhatsApp jobs must be a whole number or empty.", (iv === undefined || iv === null) && "Interviews must be a whole number.", lines.length > 10 && "Up to 10 feature lines."].filter(Boolean) as string[];
  const save = () => action.run(async () => {
    await adminRpc("admin_set_plan", {
      _key: plan.key, _max_active_posts: max as number, _interviews_included: iv as number, _voice_free: voiceFree,
      _whatsapp_jobs_per_day: wa as number, _candidate_search: search, _features: lines,
    });
    await packageRpc("admin_set_plan_access", { _key: plan.key, _trial_days: Number(trialDays), _verified_only: verifiedOnly });
    await qc.invalidateQueries({ queryKey: ["admin", "plans"] });
    await qc.invalidateQueries({ queryKey: ["public", "prices"] });
    await loadPrices(qc);
  }, "Plan saved.");
  const id = (s: string) => `${plan.key}-${s}`;
  return (
    <form className="space-y-3 py-4" onSubmit={(e) => { e.preventDefault(); if (!errors.length && accessValid) void save().catch(() => {}); }}>
      <h3 className="font-medium text-ink">{plan.label}</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><Label htmlFor={id("max")}>Active posts (empty = unlimited)</Label><Input id={id("max")} inputMode="numeric" value={maxPosts} onChange={(e) => setMaxPosts(e.target.value)} /></div>
        <div><Label htmlFor={id("iv")}>Interviews per month</Label><Input id={id("iv")} inputMode="numeric" value={interviews} onChange={(e) => setInterviews(e.target.value)} /></div>
        <div><Label htmlFor={id("wa")}>WhatsApp jobs a day (empty = none)</Label><Input id={id("wa")} inputMode="numeric" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} /></div>
      </div>
      <div className="flex flex-wrap gap-6 text-sm">
        <div><Label htmlFor={id("trial")}>Free trial (days)</Label><Input id={id("trial")} type="number" min={0} max={30} step={1} value={trialDays} onChange={e => setTrialDays(e.target.value)} /></div>
        <label className="flex items-center gap-2"><Switch checked={verifiedOnly} onCheckedChange={setVerifiedOnly} />Verified agencies only</label>
        <label className="flex items-center gap-2"><Switch checked={voiceFree} onCheckedChange={setVoiceFree} />Voice interviews free</label>
        <label className="flex items-center gap-2"><Switch checked={search} onCheckedChange={setSearch} />25 matches on free posts</label>
      </div>
      <div><Label htmlFor={id("f")}>Features (one per line, up to 10)</Label><Textarea id={id("f")} rows={4} value={features} onChange={(e) => setFeatures(e.target.value)} /></div>
      {errors.length ? <p className="text-xs text-destructive">{errors[0]}</p> : null}
      {!accessValid ? <p className="text-xs text-destructive">Free trial must be a whole number between 0 and 30 days.</p> : null}
      <Button type="submit" loading={action.pending} disabled={!changed || !!errors.length || !accessValid}>Save plan</Button>
    </form>
  );
}
