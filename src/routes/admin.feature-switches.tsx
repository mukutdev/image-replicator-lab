import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageContainer } from "@/components/app";
import { PageHeader } from "@/components/jobsanytime";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog, fmtDate } from "@/components/admin/AdminKit";
import { ListState } from "@/components/admin/LiveAdmin";

import { featureSwitchesQuery, setFeatureSwitch } from "@/lib/feature-switches";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/feature-switches")({ head: () => pageHead("Admin · Feature switches", "Turn site features on and off."), component: Page });

function Page() {
  const qc = useQueryClient();
  const query = useQuery(featureSwitchesQuery());
  const toggle = useMutation({
    mutationFn: (v: { key: string; enabled: boolean }) => setFeatureSwitch(v.key, v.enabled),
    onSuccess: (_d, v) => { toast.success(v.enabled ? "Turned on" : "Turned off"); void qc.invalidateQueries({ queryKey: featureSwitchesQuery().queryKey }); },
    onError: (e) => toast.error((e as Error).message),
  });
  // Aron #56: a switch changes the live site for everyone, so it asks first.
  const [ask, setAsk] = useState<{ key: string; label: string; enabled: boolean } | null>(null);
  return (
    <PageContainer size="default" className="space-y-5">
      <ConfirmDialog open={!!ask} onOpenChange={(o) => !o && setAsk(null)}
        title={ask ? `${ask.enabled ? "Turn on" : "Turn off"} “${ask.label}”?` : ""}
        description="This changes the live site for every visitor within about a minute."
        confirmLabel={ask?.enabled ? "Turn on" : "Turn off"}
        onConfirm={async () => { if (ask) await toggle.mutateAsync({ key: ask.key, enabled: ask.enabled }).catch(() => {}); setAsk(null); }} />
      <PageHeader title="Feature switches" description="Turn parts of the site on or off for everyone. Changes show within about a minute." />
      <ListState loading={query.isLoading} error={query.error} retry={query.refetch} />
      {query.data ? (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {query.data.map((f) => (
            <li key={f.key} className="flex items-start justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="font-medium text-ink">{f.label}</p>
                <p className="mt-1 text-sm text-muted-foreground">{f.description}</p>
                <p className="mt-1 text-xs text-muted-foreground">Last changed {fmtDate(f.updated_at)}</p>
              </div>
              <Switch aria-label={f.label} checked={f.enabled} disabled={toggle.isPending} onCheckedChange={(v) => setAsk({ key: f.key, label: f.label, enabled: v })} />
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-sm text-muted-foreground">Referral bonuses are switched on and off on the <Link to="/admin/referrals" className="font-medium text-primary">Referrals</Link> page.</p>
    </PageContainer>
  );
}
