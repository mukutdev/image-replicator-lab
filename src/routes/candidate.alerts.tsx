import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { pageHead } from "@/lib/seo";
import { activeCategories, categoryBySlug } from "@/config/categories";
import { markets } from "@/mocks/markets";
import { useSessionInfo } from "@/lib/auth";
import { createJobAlert, myJobAlerts, updateMyJobAlert, type AlertFrequency, type JobAlertRow } from "@/lib/db/alerts";
import { friendlyError } from "@/lib/db/errors";

export const Route = createFileRoute("/candidate/alerts")({
  head: () => pageHead("Job alerts", "Choose which new jobs you hear about, and how."),
  component: AlertsPage,
});

const alertsQueryKey = ["my-job-alerts"] as const;

function AlertsPage() {
  const session = useSessionInfo();
  const queryClient = useQueryClient();
  const alerts = useQuery({ queryKey: [...alertsQueryKey, session.data?.userId], queryFn: myJobAlerts });
  const [removing, setRemoving] = useState<JobAlertRow | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: alertsQueryKey });

  const frequency = useMutation({
    mutationFn: ({ id, freq }: { id: string; freq: AlertFrequency }) => updateMyJobAlert(id, { frequency: freq }),
    onSuccess: () => refresh(),
    onError: (err) => toast.error(friendlyError(err)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => updateMyJobAlert(id, { unsubscribe: true }),
    onSuccess: () => {
      toast.success("Alert deleted");
      setRemoving(null);
      refresh();
    },
    onError: (err) => toast.error(friendlyError(err)),
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Job alerts" description="New matching jobs sent to your email." />

      <CreateAlertCard email={session.data?.email ?? ""} onCreated={refresh} />

      {alerts.isLoading ? (
        <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl border border-border bg-surface" />)}</div>
      ) : alerts.isError ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{friendlyError(alerts.error)}</p>
      ) : alerts.data?.length ? (
        <ul className="space-y-3">
          {alerts.data.map((a) => (
            <li key={a.id} className="rounded-xl border border-border bg-surface p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{a.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {a.status === "pending" ? "Waiting for email confirmation" : a.frequency === "instant" ? "Instant — as soon as a match is posted" : "Daily — one summary each morning"}
                    {a.last_sent_at ? ` · Last sent ${new Date(a.last_sent_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRemoving(a)}
                  aria-label={`Delete alert ${a.label}`}
                  className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
              <div className="mt-3 flex items-center gap-2 text-sm">
                <span className={a.frequency === "daily" ? "font-semibold text-ink" : "text-muted-foreground"}>Daily</span>
                <Switch
                  checked={a.frequency === "instant"}
                  onCheckedChange={(on) => frequency.mutate({ id: a.id, freq: on ? "instant" : "daily" })}
                  disabled={frequency.isPending}
                  aria-label={`Instant alerts for ${a.label}`}
                />
                <span className={a.frequency === "instant" ? "font-semibold text-ink" : "text-muted-foreground"}>Instant</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Bell} title="No alerts yet" description="Get new jobs by email the moment they're posted." />
      )}

      <AlertDialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this alert?</AlertDialogTitle>
            <AlertDialogDescription>You'll stop getting "{removing?.label}" by email. You can create it again anytime.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep alert</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => removing && remove.mutate(removing.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete alert
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CreateAlertCard({ email, onCreated }: { email: string; onCreated: () => void }) {
  const [category, setCategory] = useState("");
  const [sub, setSub] = useState("");
  const [market, setMarket] = useState("");
  const [freq, setFreq] = useState<AlertFrequency>("daily");
  const [busy, setBusy] = useState(false);

  const subs = category ? (categoryBySlug(category)?.subcategories ?? []) : [];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!email) {
      toast.error("Your account email is missing. Please sign in again.");
      return;
    }
    setBusy(true);
    try {
      const res = await createJobAlert(email, freq, {
        categorySlug: category || undefined,
        subcategorySlug: sub || undefined,
        marketSlug: market || undefined,
      });
      if (res.already) toast.info("You already have this alert.");
      else toast.success("Alert created ✓");
      setCategory("");
      setSub("");
      setMarket("");
      onCreated();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const selectClass = "h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-ink outline-none focus:border-primary";

  return (
    <form onSubmit={submit} className="rounded-xl border border-border bg-surface p-5">
      <h2 className="text-base font-semibold text-ink">Create alert</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Category</span>
          <select value={category} onChange={(e) => { setCategory(e.target.value); setSub(""); }} className={selectClass} aria-label="Alert category">
            <option value="">All categories</option>
            {activeCategories().map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Subcategory (optional)</span>
          <select value={sub} onChange={(e) => setSub(e.target.value)} disabled={!subs.length} className={selectClass} aria-label="Alert subcategory">
            <option value="">All in this category</option>
            {subs.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Location</span>
          <select value={market} onChange={(e) => setMarket(e.target.value)} className={selectClass} aria-label="Alert location">
            <option value="">Anywhere</option>
            {markets.map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Frequency</span>
          <select value={freq} onChange={(e) => setFreq(e.target.value as AlertFrequency)} className={selectClass} aria-label="Alert frequency">
            <option value="daily">Daily — one summary each morning</option>
            <option value="instant">Instant — as soon as a match is posted</option>
          </select>
        </label>
      </div>
      <div className="mt-4 flex justify-end">
        <Button type="submit" disabled={busy} className="bg-primary text-primary-foreground hover:bg-primary-hover">
          {busy ? "Creating…" : "Create alert"}
        </Button>
      </div>
    </form>
  );
}
