import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateMyProfile } from "@/lib/db/profiles";
import { friendlyError } from "@/lib/db/errors";
export function AccountNameForm({ name }: { name?: string | null }) {
  const [value, setValue] = useState(name ?? "");
  const [saving, setSaving] = useState(false);
  const qc = useQueryClient();
  const save = async () => {
    if (!value.trim() || value.includes("@")) { toast.error("Enter your full name, not your email address."); return; }
    setSaving(true);
    try { await updateMyProfile({ full_name: value.trim() }); await Promise.all([qc.invalidateQueries({ queryKey: ["session-info"] }), qc.invalidateQueries({ queryKey: ["candidate"] }), qc.invalidateQueries({ queryKey: ["employer"] })]); toast.success("Your name is saved."); }
    catch (error) { toast.error(friendlyError(error)); } finally { setSaving(false); }
  };
  return <section className="space-y-3 border-y border-border py-5"><Label htmlFor="account-name">Full name</Label><Input id="account-name" autoComplete="name" maxLength={120} value={value} onChange={e => setValue(e.target.value)} /><Button loading={saving} loadingText="Saving…" onClick={() => void save()}>Save name</Button></section>;
}