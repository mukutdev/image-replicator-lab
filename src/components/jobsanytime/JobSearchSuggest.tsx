import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Folder, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { canSuggest, highlightTitle, jobSuggestQuery, suggestionRows, SUGGEST_DEBOUNCE_MS, type SuggestionChoice } from "@/lib/job-search-suggest";

export function JobSearchSuggest({ id, value, onChange, onChoose, placeholder, label = "Keyword", className }: {
  id?: string; value: string; onChange: (value: string) => void; onChoose: (choice: SuggestionChoice) => void;
  placeholder: string; label?: string; className?: string;
}) {
  const unique = useId();
  const listId = `${unique}-suggestions`;
  const input = useRef<HTMLInputElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [q, setQ] = useState(value.trim());
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setQ(value.trim()), SUGGEST_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  const result = useQuery({ ...jobSuggestQuery(q), enabled: open && canSuggest(value) && canSuggest(q) });
  const rows = suggestionRows(result.data);
  const choices: SuggestionChoice[] = [{ kind: "search", text: value }, ...rows.titles.map((title) => ({ kind: "title" as const, text: title.title })), ...rows.categories.map((category) => ({ kind: "category" as const, category }))];
  const visible = open && canSuggest(value);
  useEffect(() => { setActive(0); }, [value, result.data]);
  useEffect(() => {
    if (!visible) return;
    const place = () => {
      const rect = input.current?.parentElement?.getBoundingClientRect();
      if (rect) setPosition({ left: rect.left, top: rect.bottom + 6, width: rect.width });
    };
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !input.current?.parentElement?.contains(event.target) && !popup.current?.contains(event.target)) setOpen(false);
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", outside);
    };
  }, [visible]);
  useEffect(() => { popup.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [active]);
  const choose = (choice: SuggestionChoice) => { setOpen(false); onChoose(choice); };
  const count = (n: number) => `${n} ${n === 1 ? "job" : "jobs"}`;
  const optionProps = (index: number) => ({
    id: `${listId}-${index}`, role: "option", "aria-selected": active === index, "data-index": index,
    tabIndex: -1, type: "button" as const, variant: "ghost" as const,
    onPointerDown: (e: React.PointerEvent) => e.preventDefault(),
    onPointerMove: () => setActive(index),
    onClick: () => { const choice = choices[index]; if (choice) choose(choice); },
    className: cn("h-auto min-h-11 w-full justify-start rounded-none px-3 py-2 text-left whitespace-normal", active === index && "bg-muted text-ink"),
  });
  return <div className={cn("relative flex min-w-0 items-center gap-2", className)}>
    <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    <input ref={input} id={id} value={value} placeholder={placeholder} aria-label={label} autoComplete="off"
      role="combobox" aria-autocomplete="list" aria-expanded={visible} aria-controls={visible ? listId : undefined}
      aria-activedescendant={visible ? `${listId}-${active}` : undefined}
      onChange={(e) => { onChange(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
        if (canSuggest(value) && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
          e.preventDefault(); setOpen(true);
          setActive((prev) => (prev + (e.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length);
        }
        if (e.key === "Enter" && visible) { e.preventDefault(); const choice = choices[active]; if (choice) choose(choice); }
      }}
      className="w-full min-w-0 bg-transparent text-base text-ink outline-none placeholder:text-muted-foreground" />
    {visible && position && createPortal(<div ref={popup} id={listId} role="listbox" aria-label="Job search suggestions"
      style={position} className="fixed z-50 max-h-[60vh] overflow-y-auto overscroll-contain rounded-xl border border-border bg-surface py-1 text-ink shadow-raised">
      <Button {...optionProps(0)}><Search aria-hidden /><span className="min-w-0 break-words">Search for &quot;{value}&quot;</span></Button>
      {rows.titles.length > 0 && <div role="group" aria-label="Job titles">
        <div className="px-3 pb-1 pt-3 text-xs font-semibold text-muted-foreground">Job titles</div>
        {rows.titles.map((row, i) => <Button key={`${row.title}-${i}`} {...optionProps(i + 1)}>
          <span className="min-w-0 flex-1 break-words font-normal">{highlightTitle(row.title, value).map((part, j) => part.match ? <strong key={j}>{part.text}</strong> : <span key={j}>{part.text}</span>)}{row.related && <span className="ml-2 text-xs text-muted-foreground">Related</span>}</span>
          <span className="shrink-0 text-xs text-muted-foreground">{count(row.count)}</span>
        </Button>)}
      </div>}
      {rows.categories.length > 0 && <div role="group" aria-label="Categories">
        <div className="px-3 pb-1 pt-3 text-xs font-semibold text-muted-foreground">Categories</div>
        {rows.categories.map((row, i) => <Button key={`${row.category_slug}-${row.subcategory_slug}-${i}`} {...optionProps(rows.titles.length + 1 + i)}>
          <Folder className="text-muted-foreground" aria-hidden /><span className="min-w-0 flex-1 break-words">{row.name}{row.parent && <span className="block text-xs font-normal text-muted-foreground">in {row.parent}</span>}</span>
          <span className="shrink-0 text-xs text-muted-foreground">{count(row.count)}</span>
        </Button>)}
      </div>}
      {!rows.titles.length && !rows.categories.length && !result.isFetching && q === value.trim() && <div role="presentation" className="px-3 py-3 text-sm text-muted-foreground">No suggestions. Press Search to look for all jobs with this word.</div>}
    </div>, document.body)}
  </div>;
}