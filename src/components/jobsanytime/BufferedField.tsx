import { forwardRef, startTransition, useEffect, useRef, useState, type ComponentProps, type KeyboardEvent } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/**
 * While focused, the field's own text is the only source of truth: outside
 * value changes (draft saves, re-renders) are ignored until blur, so fast
 * typing and pasting never lose characters. Parent updates run inside
 * startTransition so a heavy re-render can never block a keystroke; blur and
 * Enter flush the latest value synchronously so actions like Generate and
 * Preview always see the full text.
 */
function useBuffered(value: string, onValue: (v: string) => void) {
  const [local, setLocal] = useState(value);
  const focused = useRef(false);
  const latest = useRef(value);
  useEffect(() => {
    if (!focused.current) {
      latest.current = value;
      setLocal(value);
    }
  }, [value]);
  return {
    value: local,
    onFocus: () => { focused.current = true; },
    onBlur: () => { focused.current = false; onValue(latest.current); },
    onEnter: () => { onValue(latest.current); },
    change: (v: string) => {
      latest.current = v;
      setLocal(v);
      startTransition(() => onValue(v));
    },
  };
}

type TAProps = Omit<ComponentProps<typeof Textarea>, "value" | "onChange"> & { value: string; onValueChange: (v: string) => void };
export const BufferedTextarea = forwardRef<HTMLTextAreaElement, TAProps>(function BufferedTextarea({ value, onValueChange, onFocus, onBlur, onKeyDown, ...rest }, ref) {
  const b = useBuffered(value, onValueChange);
  return (
    <Textarea
      ref={ref}
      {...rest}
      value={b.value}
      onFocus={(e) => { b.onFocus(); onFocus?.(e); }}
      onBlur={(e) => { b.onBlur(); onBlur?.(e); }}
      onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === "Enter") b.onEnter(); onKeyDown?.(e); }}
      onChange={(e) => b.change(e.target.value)}
    />
  );
});

type InProps = Omit<ComponentProps<typeof Input>, "value" | "onChange"> & { value: string; onValueChange: (v: string) => void; transform?: (v: string) => string };
export const BufferedInput = forwardRef<HTMLInputElement, InProps>(function BufferedInput({ value, onValueChange, transform, onFocus, onBlur, onKeyDown, ...rest }, ref) {
  const b = useBuffered(value, onValueChange);
  return (
    <Input
      ref={ref}
      {...rest}
      value={b.value}
      onFocus={(e) => { b.onFocus(); onFocus?.(e); }}
      onBlur={(e) => { b.onBlur(); onBlur?.(e); }}
      onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") b.onEnter(); onKeyDown?.(e); }}
      onChange={(e) => b.change(transform ? transform(e.target.value) : e.target.value)}
    />
  );
});
