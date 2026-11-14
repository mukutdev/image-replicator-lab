import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { pdfPageStatus, previewDesignKey, previewResumePdf, type ResumeContent, type ResumePdfPreview } from "@/lib/resume-builder";
import { ResumePaper } from "./ResumePresentation";

function PdfCanvas({ pdf, number, width, zoom }: { pdf: PDFDocumentProxy; number: number; width: number; zoom: "fit" | "100" }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stopped = false;
    let task: RenderTask | undefined;
    void pdf.getPage(number).then(async (page) => {
      const el = canvas.current;
      if (stopped || !el || width <= 0) return;
      const base = page.getViewport({ scale: 96 / 72 });
      const scale = zoom === "100" ? 96 / 72 : (96 / 72) * Math.min(1, Math.max(0.1, (width - 32) / base.width));
      const view = page.getViewport({ scale });
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.ceil(view.width * ratio); el.height = Math.ceil(view.height * ratio);
      el.style.width = `${view.width}px`; el.style.height = `${view.height}px`;
      task = page.render({ canvas: el, viewport: view, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] });
      await task.promise;
    }).catch(() => { /* Document replacement or cancelled render; parent handles load errors. */ });
    return () => { stopped = true; task?.cancel(); };
  }, [pdf, number, width, zoom]);
  return <canvas ref={canvas} aria-label={`Resume PDF page ${number}`} role="img" className="resume-pdf-canvas" />;
}

export function ResumePdfPreview({ content, proposalContent, highlight, onDropped }: { content: ResumeContent; proposalContent: ResumeContent; highlight: Set<string>; onDropped: (dropped: boolean) => void }) {
  const [zoom, setZoom] = useState<"fit" | "100">("fit");
  const [width, setWidth] = useState(0);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [result, setResult] = useState<(ResumePdfPreview & { fit: boolean }) | null>(null);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [page, setPage] = useState(1);
  const frame = useRef<HTMLDivElement>(null);
  const sequence = useRef(0);
  const lastDesign = useRef(previewDesignKey(content));
  const documents = useRef(new Set<PDFDocumentProxy>());
  const onDroppedRef = useRef(onDropped);
  onDroppedRef.current = onDropped;
  const suggestions = highlight.size > 0;
  const empty = !content.name.trim() && !content.summary.trim() && !content.experience.length;
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout>;
    const observer = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => setWidth(el.clientWidth), 150); });
    observer.observe(el);
    return () => { clearTimeout(timer); observer.disconnect(); };
  }, []);
  useEffect(() => {
    const id = ++sequence.current;
    const design = previewDesignKey(content);
    const delay = design !== lastDesign.current ? 300 : 900;
    lastDesign.current = design;
    if (empty || suggestions) { setUpdating(false); return; }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const current = () => !stopped && sequence.current === id;
    const load = async () => {
      if (!current()) return;
      setUpdating(true); setError(null);
      try {
        const response = await previewResumePdf(content);
        if (!current()) return;
        const [library, { default: workerUrl }] = await Promise.all([import("pdfjs-dist/legacy/build/pdf.mjs"), import("@/lib/resume-pdf-worker")]);
        library.GlobalWorkerOptions.workerSrc = workerUrl;
        const bytes = Uint8Array.from(atob(response.pdf_base64), (c) => c.charCodeAt(0));
        const loading = library.getDocument({ data: bytes });
        const next = await loading.promise;
        if (!current()) { void next.loadingTask.destroy(); return; }
        documents.current.add(next);
        setPdf(next); setResult({ ...response, pages: next.numPages, fit: content.fit_one_page }); setPage(1);
        onDroppedRef.current(response.dropped_characters);
        setUpdating(false);
      } catch (e) {
        if (!current()) return;
        setUpdating(false);
        if ((e as { status?: number }).status === 429) { setError("Preview paused for a moment"); timer = setTimeout(() => { void load(); }, 20000); }
        else setError("Preview didn't update");
      }
    };
    setUpdating(true);
    timer = setTimeout(() => { void load(); }, delay);
    return () => { stopped = true; clearTimeout(timer); };
  }, [content, empty, suggestions, retry]);
  useEffect(() => {
    // Old documents stay alive through the commit so their canvases can finish cleanup.
    for (const old of documents.current) if (old !== pdf) { documents.current.delete(old); void old.loadingTask.destroy(); }
  }, [pdf]);
  useEffect(() => () => { for (const doc of documents.current) void doc.loadingTask.destroy(); documents.current.clear(); }, []);
  const pages = result?.pages ?? 1;
  return <div className="resume-preview-panel">
    <div className="flex flex-wrap items-center justify-between gap-2 pb-3"><div className="flex items-center gap-2"><p className="text-xs font-semibold text-muted-foreground">LIVE PREVIEW</p>{updating && !suggestions ? <Badge variant="neutral" role="status">Updating…</Badge> : null}</div><div className="flex gap-1 rounded-lg border border-border bg-surface p-1" role="group" aria-label="Preview zoom">{(["fit", "100"] as const).map((z) => <Button key={z} size="sm" variant={zoom === z ? "secondary" : "ghost"} aria-pressed={zoom === z} onClick={() => setZoom(z)} className="min-h-8!">{z === "fit" ? "Fit" : "100%"}</Button>)}</div></div>
    {suggestions ? <p className="pb-2 text-xs text-muted-foreground">Suggested changes highlighted</p> : null}
    <div ref={frame} className="paper-viewport" onScroll={(e) => {
      const canvases = e.currentTarget.querySelectorAll("canvas");
      let current = 1;
      canvases.forEach((c, i) => { if (c.offsetTop - e.currentTarget.offsetTop <= e.currentTarget.scrollTop + 32) current = i + 1; });
      setPage(current);
    }}>
      {suggestions ? <ContinuousProposal content={proposalContent} highlight={highlight} width={width} zoom={zoom} /> : empty ? <div className="paper-empty"><p>Your resume preview appears here as you type.</p></div> : pdf ? Array.from({ length: pdf.numPages }, (_, i) => <PdfCanvas key={`${pdf.fingerprints[0]}-${i}`} pdf={pdf} number={i + 1} width={width} zoom={zoom} />) : <Skeleton className="aspect-[17/22] w-full" />}
    </div>
    {!suggestions && !empty ? <><p className="pt-3 text-center text-xs text-muted-foreground">Page {Math.min(page, pages)} of {pages}</p><p className="mt-1 text-center text-xs text-muted-foreground" aria-live="polite">{result ? pdfPageStatus(result.pages, result.scale, result.fit) : ""}</p>{error ? <div className="mt-2 flex items-center justify-center gap-1 text-xs text-muted-foreground" role="status">{error}{error !== "Preview paused for a moment" ? <Button variant="link" size="sm" className="min-h-8! px-1 text-xs" onClick={() => setRetry((v) => v + 1)}>· Retry</Button> : null}</div> : null}</> : null}
  </div>;
}

function ContinuousProposal({ content, highlight, width, zoom }: { content: ResumeContent; highlight: Set<string>; width: number; zoom: "fit" | "100" }) {
  const paper = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(1056);
  useEffect(() => { const el = paper.current; if (!el) return; const observer = new ResizeObserver(() => setHeight(el.scrollHeight)); observer.observe(el); return () => observer.disconnect(); }, []);
  const scale = zoom === "100" ? 1 : Math.min(1, Math.max(0.1, (width - 32) / 816));
  return <div className="paper-scaled-frame" style={{ width: 816 * scale, height: height * scale }}><div ref={paper} className="resume-continuous-paper" style={{ transform: `scale(${scale})` }}><ResumePaper c={content} highlight={highlight} /></div></div>;
}