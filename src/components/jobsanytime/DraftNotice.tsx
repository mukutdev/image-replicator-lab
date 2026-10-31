import { Button } from "@/components/ui/button";
export function DraftNotice({ timestamp, onDiscard }: { timestamp: number | null; onDiscard: () => void }) {
  if (!timestamp) return null;
  return <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground" role="status">
    Restored your unsaved draft from {new Date(timestamp).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} ·
    <Button type="button" size="sm" variant="link" className="h-auto px-1 text-xs" onClick={onDiscard}>Discard</Button>
  </div>;
}