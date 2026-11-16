import { UserRound } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { applicantName } from "@/lib/applicant-name";
import { cn } from "@/lib/utils";

/** Soft background pairs; picked per person so list rows don't all look identical. */
export const AVATAR_TONES = [
  "bg-brand-50 text-brand-700",
  "bg-success-bg text-success-fg",
  "bg-warning-bg text-warning-fg",
  "bg-info-bg text-info-fg",
  "bg-danger-bg text-danger-fg",
  "bg-muted text-ink",
] as const;

/** Stable tone index from an id (or name) hash. */
export function avatarTone(seed: string | null | undefined): string {
  const key = seed ?? "";
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(h) % AVATAR_TONES.length]!;
}

/** Initials from the real name, or a neutral person icon when the name is missing. */
export function applicantInitials(name: string | null | undefined): string | null {
  const label = applicantName(name);
  if (label === "Applicant") return null;
  return label.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join("");
}

export function ApplicantAvatar({ name, seed, className }: { name?: string | null | undefined; seed?: string | null | undefined; className?: string }) {
  const initials = applicantInitials(name);
  return <Avatar className={cn("size-10 shrink-0", className)}><AvatarFallback className={cn("text-xs font-semibold", initials ? avatarTone(seed ?? name) : "bg-muted text-muted-foreground")}>{initials ?? <UserRound className="size-5" aria-hidden />}</AvatarFallback></Avatar>;
}
