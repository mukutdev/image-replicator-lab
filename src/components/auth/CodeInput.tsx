import { forwardRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeCode } from "@/lib/email-code";

export const CodeInput = forwardRef<HTMLInputElement, { value: string; onChange: (code: string) => void; disabled?: boolean; error?: string | null }>(function CodeInput({ value, onChange, disabled, error }, ref) {
  return <div className="space-y-2">
    <Label htmlFor="email-code">6-digit code</Label>
    <Input ref={ref} id="email-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={value} onChange={e => onChange(normalizeCode(e.target.value))} disabled={disabled} autoFocus aria-invalid={!!error} aria-describedby={error ? "email-code-error" : undefined} className="h-14 text-center font-mono text-2xl md:text-2xl" />
    {error ? <p id="email-code-error" role="alert" className="text-sm text-destructive">{error}</p> : null}
  </div>;
});