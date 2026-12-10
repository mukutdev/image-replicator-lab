import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FileText, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { helpSearchQuery } from "@/lib/help-articles";
import { cn } from "@/lib/utils";

/** Debounced text for search-as-you-type (300 ms). */
export function useDebounced(value: string, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** Matching help articles for what someone is typing (Help page search box and the chat assistant). */
export function HelpArticleHits({ text, limit = 3, onOpen, className, compact = false }: { text: string; limit?: number; onOpen?: () => void; className?: string; compact?: boolean }) {
  const q = useDebounced(text);
  const hits = useQuery({ ...helpSearchQuery(q, limit), enabled: q.trim().length >= 3 });
  if (q.trim().length < 3 || !hits.data?.length) return null;
  return (
    <div className={cn("space-y-1.5", className)} aria-live="polite">
      <p className="text-xs font-medium text-muted-foreground">{compact ? "Helpful articles" : "Articles that may help"}</p>
      <ul className="space-y-1.5">
        {hits.data.map((h) => (
          <li key={h.slug}>
            <Link to="/help/$slug" params={{ slug: h.slug }} onClick={onOpen}
              className="flex items-start gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm hover:border-primary/40">
              <FileText className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0"><span className="block font-medium text-ink">{h.title}</span>{compact ? null : <span className="block text-xs text-muted-foreground">{h.summary}</span>}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Help page search box: articles appear while typing. */
export function HelpSearchBox() {
  const [text, setText] = useState("");
  return (
    <div className="space-y-3">
      <label htmlFor="help-search" className="text-sm font-semibold text-ink">What do you need help with?</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input id="help-search" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. upload my resume, post a job, delete my account" className="h-11 pl-9" autoComplete="off" />
      </div>
      <HelpArticleHits text={text} limit={5} />
    </div>
  );
}
