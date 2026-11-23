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
  if (!timestamp || hiddenFor === timestamp) return null;
  return <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-sm text-ink" role="status">
    <span>Continue your draft from {draftAgo(timestamp)}?</span>
    <span className="flex gap-2">
      <Button type="button" size="sm" onClick={() => setHiddenFor(timestamp)}>Continue</Button>
      <Button type="button" size="sm" variant="outline" onClick={onDiscard}>Start fresh</Button>
    </span>
  </div>;
}
