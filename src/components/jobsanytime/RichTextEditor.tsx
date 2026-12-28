import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { AlignLeft, Bold, Check, Italic, List, ListOrdered, Loader2, Minimize2, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { sanitizeDescription, sanitizePastedHtml, toEditorHtml } from "@/lib/rich-text";
import { AiProgress, AI_REWRITE_STEPS } from "@/components/jobsanytime/AiProgress";
import { AiWriterMessage, rewriteDescription, type RewriteMode } from "@/lib/ai-job-writer";

// Dec 29 (PostHog React #185): built once. A new StarterKit / editorProps object on every render made the editor
// re-apply its options each render, which can loop renders ("Maximum update depth exceeded").
const EXTENSIONS = [StarterKit.configure({
  heading: false, blockquote: false, code: false, codeBlock: false, horizontalRule: false, strike: false,
  link: false, underline: false,
})];

const PILLS: { mode: RewriteMode; label: string; icon: typeof Bold }[] = [
  { mode: "shorten", label: "Shorten", icon: Minimize2 },
  { mode: "elaborate", label: "Elaborate", icon: AlignLeft },
  { mode: "polish", label: "Polish", icon: Wand2 },
  { mode: "bullets", label: "Bullet Points", icon: List },
];

export function RichTextEditor({ value, onChange, id, ai = true, invalid, onAiComplete, onRecoveredUndo, hasRecoveredUndo, hideSalary = false, aiSignInHref }: { hideSalary?: boolean; /** Visitors: where "Sign in to keep using AI" returns to when the hourly AI limit is hit. */ aiSignInHref?: string; value: string; onChange: (html: string) => void; id?: string; ai?: boolean; invalid?: boolean; onAiComplete?: (html: string, previous: string) => void; onRecoveredUndo?: () => string | undefined; hasRecoveredUndo?: boolean }) {
  const [busy, setBusy] = useState<RewriteMode | null>(null);
  const [done, setDone] = useState(false);
  const [undoUntil, setUndoUntil] = useState(0);
  const [textLen, setTextLen] = useState(0);
  const lastEmitted = useRef<string>("");
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const aiCompleteRef = useRef(onAiComplete);
  aiCompleteRef.current = onAiComplete;

  const hasUndoRef = useRef(hasRecoveredUndo);
  hasUndoRef.current = hasRecoveredUndo;
  const restoreRef = useRef<() => void>(() => {});
  const editorRef = useRef<ReturnType<typeof useEditor>>(null);

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: EXTENSIONS,
    content: toEditorHtml(value),
    editorProps: {
      attributes: { class: "ProseMirror px-3 py-2.5 text-sm", ...(id ? { id } : {}), "aria-label": "Job description" },
      transformPastedHTML: (html) => sanitizePastedHtml(html),
      handleKeyDown: (_view, event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !event.shiftKey && !editorRef.current?.can().undo() && hasUndoRef.current) {
          event.preventDefault(); restoreRef.current(); return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: e }) => {
      const html = e.isEmpty ? "" : e.getHTML();
      lastEmitted.current = html;
      setTextLen(e.getText().trim().length);
      onChangeRef.current(html);
    },
    onCreate: ({ editor: e }) => setTextLen(e.getText().trim().length),
  }, [id ?? "rte"]); // options are applied once; later values reach the editor through refs and the effect below
  editorRef.current = editor;

  // external value change (e.g. AI generate)
  useEffect(() => {
    if (!editor || value === lastEmitted.current) return;
    lastEmitted.current = value;
    editor.chain().setMeta("addToHistory", false).setContent(toEditorHtml(value), { emitUpdate: false }).run();
    setTextLen(editor.getText().trim().length);
  }, [value, editor]);

  useEffect(() => {
    if (!undoUntil) return;
    const t = setTimeout(() => setUndoUntil(0), undoUntil - Date.now());
    return () => clearTimeout(t);
  }, [undoUntil]);

  const rewrite = async (mode: RewriteMode) => {
    if (!editor || busy) return;
    setBusy(mode);
    try {
      const previous = editor.getHTML();
      const html = sanitizeDescription(await rewriteDescription(mode, previous, hideSalary));
      // one undoable transaction
      editor.chain().focus().selectAll().insertContent(html).run();
      aiCompleteRef.current?.(editor.getHTML(), previous);
      setUndoUntil(Date.now() + 10000);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch (err) {
      const limited = err instanceof AiWriterMessage && err.status === 429 && !!aiSignInHref;
      toast.error(err instanceof AiWriterMessage ? err.message : "We couldn't rewrite this right now. Please try again.",
        limited ? { action: { label: "Sign in to keep using AI", onClick: () => { window.location.assign(`/login?redirect=${encodeURIComponent(aiSignInHref)}`); } } } : undefined);
    } finally { setBusy(null); }
  };

  restoreRef.current = () => restoreUndo();
  const restoreUndo = () => {
    const previous = onRecoveredUndo?.();
    if (previous === undefined || !editor) return;
    editor.chain().setMeta("addToHistory", false).setContent(toEditorHtml(previous)).run();
    setUndoUntil(0);
  };

  const tool = (label: string, Icon: typeof Bold, active: boolean, run: () => void) => (
    <button type="button" aria-label={label} title={label} aria-pressed={active} disabled={!!busy}
      onMouseDown={(e) => e.preventDefault()} onClick={run}
      className={cn("inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-ink disabled:opacity-50", active && "bg-muted text-ink")}>
      <Icon className="size-4" />
    </button>
  );

  return (
    <div className="space-y-2">
      <div className={cn("overflow-hidden rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring", invalid ? "border-destructive" : "border-input")}>
        <div className="flex gap-1 border-b border-border bg-surface px-1.5 py-1">
          {tool("Bold", Bold, !!editor?.isActive("bold"), () => editor?.chain().focus().toggleBold().run())}
          {tool("Italic", Italic, !!editor?.isActive("italic"), () => editor?.chain().focus().toggleItalic().run())}
          {tool("Numbered list", ListOrdered, !!editor?.isActive("orderedList"), () => editor?.chain().focus().toggleOrderedList().run())}
          {tool("Bullet list", List, !!editor?.isActive("bulletList"), () => editor?.chain().focus().toggleBulletList().run())}
        </div>
        <div className={cn("rich-text relative max-h-[28rem] overflow-y-auto", busy && "rt-shimmer pointer-events-none")} aria-busy={!!busy}>
          <EditorContent editor={editor} />
        </div>
      </div>
      {ai && textLen >= 20 ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground"><Sparkles className="size-3.5 text-primary" />AI rewrite:</span>
            {PILLS.map(({ mode, label, icon: Icon }) => (
              <button key={mode} type="button" disabled={!!busy} onClick={() => void rewrite(mode)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink transition-colors hover:border-primary/40 hover:bg-primary/5 disabled:opacity-50">
                {busy === mode ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" /> : <Icon className="size-3.5" />}{label}
              </button>
            ))}
            {done ? <span className="animate-pop inline-flex items-center gap-1 text-xs font-semibold text-match-strong-foreground"><Check className="size-3.5" />Done</span> : null}
            {undoUntil || hasRecoveredUndo ? <button type="button" className="text-xs font-medium text-primary underline-offset-2 hover:underline" onClick={() => { if (hasRecoveredUndo) restoreUndo(); else editor?.chain().focus().undo().run(); setUndoUntil(0); }}>Undo</button> : null}
          </div>
          <AiProgress active={!!busy} steps={AI_REWRITE_STEPS} />
        </div>
      ) : null}
    </div>
  );
}
