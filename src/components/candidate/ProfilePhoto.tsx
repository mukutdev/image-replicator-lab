import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CandidateAvatar } from "@/components/jobsanytime/CandidateAvatar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { prepareAvatar, validateAvatarFile } from "@/lib/candidate-avatars";
import { upsertMyCandidateProfile } from "@/lib/db/profiles";

export function ProfilePhoto({ userId, name, path, compact = false }: { userId: string; name: string; path: string | null; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [currentPath, setCurrentPath] = useState(path);
  const busy = !!progress;
  const refresh = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["candidate-avatars"] }), qc.invalidateQueries({ queryKey: ["candidate", "profile", userId] })]);
  };
  const change = async (file: File | null) => {
    if (busy) return;
    setError("");
    let uploaded: string | null = null;
    let saved = false;
    try {
      if (file) {
        validateAvatarFile(file);
        setProgress("Preparing photo…");
        const blob = await prepareAvatar(file);
        setProgress("Uploading photo…");
        uploaded = `${userId}/avatar-${Date.now()}.jpg`;
        const upload = await supabase.storage.from("avatars").upload(uploaded, blob, { contentType: "image/jpeg" });
        if (upload.error) throw new Error("Couldn't upload your photo. Please try again.");
      }
      setProgress(file ? "Saving photo…" : "Removing photo…");
      await upsertMyCandidateProfile({ avatar_path: uploaded });
      saved = true;
      const old = currentPath;
      setCurrentPath(uploaded);
      await refresh();
      if (old?.startsWith(`${userId}/`)) {
        const removed = await supabase.storage.from("avatars").remove([old]);
        if (removed.error) toast.warning("Your photo was updated, but the old file couldn't be deleted.");
      }
      toast.success(file ? "Photo saved" : "Photo removed");
    } catch (e) {
      if (uploaded && !saved) await supabase.storage.from("avatars").remove([uploaded]);
      setError(e instanceof Error ? e.message : "Couldn't update your photo. Please try again.");
    } finally { setProgress(""); }
  };
  if (compact) return <div className="relative" aria-label="Profile photo">
    <CandidateAvatar userId={userId} name={name} size="xl" className="size-[72px] ring-2 ring-profile-on-hero shadow-profile-avatar sm:size-24" />
    <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="absolute -bottom-1 -right-1 size-11 rounded-full bg-surface" disabled={busy} aria-label="Profile photo options"><Camera className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="start"><DropdownMenuItem onSelect={() => input.current?.click()}>{currentPath ? "Change photo" : "Add photo"}</DropdownMenuItem>{currentPath ? <DropdownMenuItem onSelect={() => void change(null)}>Remove photo</DropdownMenuItem> : null}</DropdownMenuContent></DropdownMenu>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label="Choose profile photo" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void change(file); }} />
    {progress || error ? <p role={error ? "alert" : "status"} className="absolute left-0 top-full z-10 mt-2 w-56 rounded-lg border border-border bg-surface p-2 text-xs text-ink shadow-sm">{error || progress}</p> : null}
  </div>;
  return <section className="flex flex-wrap items-center gap-5 border-b border-border pb-5" aria-label="Profile photo">
    <div className="relative shrink-0"><CandidateAvatar userId={userId} name={name} size="xl" /><Button variant="outline" size="icon" className="absolute -bottom-1 -right-1 size-11 rounded-full bg-surface" aria-label={currentPath ? "Change photo" : "Add photo"} title={currentPath ? "Change photo" : "Add photo"} disabled={busy} onClick={() => input.current?.click()}><Camera className="size-4" /></Button></div>
    <div className="min-w-0 flex-1 space-y-2"><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => input.current?.click()}>{currentPath ? "Change photo" : "Add photo"}</Button>{currentPath ? <Button variant="ghost" disabled={busy} onClick={() => void change(null)}><Trash2 className="size-4" />Remove photo</Button> : null}</div><p className="text-xs text-muted-foreground">Optional. Employers see your photo only after you apply to their job.</p>{progress ? <p role="status" className="text-sm text-primary">{progress}</p> : null}{error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}</div>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label="Choose profile photo" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void change(file); }} />
  </section>;
}