import { forwardRef, useEffect, useRef, useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/**
 * While focused, the field's own text is the only source of truth: outside
 * value changes (draft saves, re-renders) are ignored until blur, so fast
 * typing and pasting never lose characters.
 */
function useBuffered(value: string, onValue: (v: string) => void) {
  const [local, setLocal] = useState(value);
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setLocal(value); }, [value]);
  return {
    value: local,
    onFocus: () => { focused.current = true; },
    onBlur: () => { focused.current = false; },
    change: (v: string) => { setLocal(v); onValue(v); },
  };
}

type TAProps = Omit<ComponentProps<typeof Textarea>, "value" | "onChange"> & { value: string; onValueChange: (v: string) => void };
export const BufferedTextarea = forwardRef<HTMLTextAreaElement, TAProps>(function BufferedTextarea({ value, onValueChange, onFocus, onBlur, ...rest }, ref) {
  const b = useBuffered(value, onValueChange);
  return <Textarea ref={ref} {...rest} value={b.value} onFocus={(e) => { b.onFocus(); onFocus?.(e); }} onBlur={(e) => { b.onBlur(); onBlur?.(e); }} onChange={(e) => b.change(e.target.value)} />;
});

type InProps = Omit<ComponentProps<typeof Input>, "value" | "onChange"> & { value: string; onValueChange: (v: string) => void; transform?: (v: string) => string };
export const BufferedInput = forwardRef<HTMLInputElement, InProps>(function BufferedInput({ value, onValueChange, transform, onFocus, onBlur, ...rest }, ref) {
  const b = useBuffered(value, onValueChange);
  return <Input ref={ref} {...rest} value={b.value} onFocus={(e) => { b.onFocus(); onFocus?.(e); }} onBlur={(e) => { b.onBlur(); onBlur?.(e); }} onChange={(e) => b.change(transform ? transform(e.target.value) : e.target.value)} />;
});
