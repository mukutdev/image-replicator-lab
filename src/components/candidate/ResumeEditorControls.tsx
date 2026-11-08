import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { BULLET_MAX, type ResumeContent } from "@/lib/resume-builder";
import { bulletCounterState, insertBullet, removeEmptyBullet, resumeSectionCompletion } from "@/lib/resume-editor";

const sections = [
  ["resume-contact", "Contact"], ["resume-summary", "Summary"],
  ["resume-experience", "Experience"], ["resume-education", "Education"],
  ["resume-skills", "Skills"], ["resume-languages", "More"],
] as const;

export function ResumeSectionNav({ content, onGoTo }: { content: ResumeContent; onGoTo: (id: string) => void }) {
  const [active, setActive] = useState<string>("resume-contact");
  const nav = useRef<HTMLElement>(null);
  const completion = resumeSectionCompletion(content);
  useEffect(() => {
    const el = nav.current;
    if (!el) return;
    const wrapper = el.closest<HTMLElement>(".resume-editor-root");
    const resize = new ResizeObserver(() => wrapper?.style.setProperty("--resume-nav-height", `${el.offsetHeight}px`));
    resize.observe(el);
    let frame = 0;
    const update = () => {
      const line = el.getBoundingClientRect().bottom + 24;
      let current: string = sections[0][0];
      let closest = Infinity;
      for (const [id] of sections) {
        const section = document.getElementById(id);
        if (!section) continue;
        const bounds = section.getBoundingClientRect();
        const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
        const distance = !atEnd && bounds.top <= line && bounds.bottom > line ? 0 : Math.abs(bounds.top - line);
        if (distance < closest) { closest = distance; current = id; }
      }
      setActive(current);
    };
    const scroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll);
    update();
    return () => { resize.disconnect(); cancelAnimationFrame(frame); window.removeEventListener("scroll", scroll); window.removeEventListener("resize", scroll); };
  }, []);
  useEffect(() => {
    const el = nav.current;
    const pill = el?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!el || !pill) return;
    const left = pill.offsetLeft;
    if (left < el.scrollLeft) el.scrollTo({ left, behavior: "instant" });
    else if (left + pill.offsetWidth > el.scrollLeft + el.clientWidth) el.scrollTo({ left: left + pill.offsetWidth - el.clientWidth, behavior: "instant" });
  }, [active]);
  return <nav ref={nav} className="resume-section-nav" aria-label="Resume sections">
    {sections.map(([id, label]) => <Button key={id} variant="ghost" size="sm" aria-current={active === id ? "location" : undefined}
      className={`min-h-11 shrink-0 gap-1 rounded-full px-2 text-xs ${active === id ? "bg-primary/10 text-ink" : "text-muted-foreground"}`}
      onClick={() => onGoTo(id)}>{label}{completion[id] ? <Check className="size-3 text-match-strong-foreground" aria-label="Complete" /> : null}</Button>)}
  </nav>;
}

export function ResumeBulletList({ bullets, onChange }: { bullets: string[]; onChange: (bullets: string[]) => void }) {
  const id = useId();
  const refs = useRef<Array<HTMLTextAreaElement | null>>([]);
  const [focus, setFocus] = useState<number | null>(null);
  useLayoutEffect(() => {
    const inputs = refs.current.filter((el): el is HTMLTextAreaElement => !!el);
    const grow = () => inputs.forEach((el) => { el.style.height = "0px"; el.style.height = `${el.scrollHeight + 2}px`; });
    grow();
    // Observe width only: textarea height changes must not retrigger the observer.
    const parent = inputs[0]?.parentElement;
    let width = parent?.clientWidth;
    const widthObserver = new ResizeObserver(() => { if (parent?.clientWidth !== width) { width = parent?.clientWidth; grow(); } });
    if (parent) widthObserver.observe(parent);
    return () => { widthObserver.disconnect(); };
  }, [bullets]);
  useLayoutEffect(() => {
    if (focus == null) return;
    const el = refs.current[focus];
    el?.focus();
    if (el) el.setSelectionRange(el.value.length, el.value.length);
    setFocus(null);
  }, [bullets, focus]);
  const remove = (index: number) => { onChange(bullets.filter((_, i) => i !== index)); setFocus(Math.max(0, index - 1)); };
  return <>{bullets.map((b, index) => {
    const state = bulletCounterState(b.length);
    return <div key={index} className="resume-bullet group">
      <div className="flex items-start gap-2">
        <Textarea ref={(el) => { refs.current[index] = el; }} rows={1} className="resume-bullet-input min-h-11 resize-none overflow-hidden py-2.5"
          aria-label={`Bullet ${index + 1}`} aria-describedby={state !== "hidden" ? `${id}-bullet-counter-${index}` : undefined} value={b} maxLength={BULLET_MAX + 50}
          onChange={(e) => onChange(bullets.map((v, i) => i === index ? e.target.value : v))}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter") { e.preventDefault(); const next = insertBullet(bullets, index); onChange(next.bullets); setFocus(next.focus); }
            if (e.key === "Backspace") { const next = removeEmptyBullet(bullets, index); if (next) { e.preventDefault(); onChange(next.bullets); setFocus(next.focus); } }
          }} />
        <Button variant="ghost" size="icon" className="resume-bullet-delete size-11 shrink-0" aria-label={`Remove bullet ${index + 1}`} onClick={() => remove(index)}><Trash2 className="size-4" /></Button>
      </div>
      {state !== "hidden" ? <p id={`${id}-bullet-counter-${index}`} className={`mt-1 text-right text-xs ${state === "over" ? "text-destructive" : "text-warning"}`}>{b.length} / {BULLET_MAX}</p> : null}
    </div>;
  })}</>;
}