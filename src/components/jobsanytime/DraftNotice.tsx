import { useState } from "react";
import { Button } from "@/components/ui/button";

/** "5 minutes ago" style wording for a draft timestamp. */
export function draftAgo(timestamp: number, now = Date.now()): string {
  const mins = Math.max(0, Math.round((now - timestamp) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** Shown at the top of a form when a saved draft was found: Continue keeps it, Start fresh clears it. */
export function DraftNotice({ timestamp, onDiscard }: { timestamp: number | null; onDiscard: () => void }) {
  const [hiddenFor, setHiddenFor] = useState<number | null>(null);
  // Aron #45: "Start fresh" wipes the draft, so it asks once first.
  const [confirming, setConfirming] = useState(false);
  if (!timestamp || hiddenFor === timestamp) return null;
  if (confirming) return <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning-dot/40 bg-warning-bg px-3 py-2 text-sm text-warning-fg" role="alert">
    <span>Delete this draft and start an empty form? This can't be undone.</span>
    <span className="flex gap-2">
      <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(false)}>Keep draft</Button>
      <Button type="button" size="sm" variant="destructive" onClick={() => { setConfirming(false); onDiscard(); }}>Delete draft</Button>
    </span>
  </div>;
  return <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-sm text-ink" role="status">
    <span>Continue your draft from {draftAgo(timestamp)}?</span>
    <span className="flex gap-2">
      <Button type="button" size="sm" onClick={() => setHiddenFor(timestamp)}>Continue</Button>
      <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(true)}>Start fresh</Button>
    </span>
  </div>;
}
