import { createContext, useContext, type ReactNode } from "react";
import { UserRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { applicantInitials, avatarTone } from "@/lib/avatar-identity";
import { useCandidateAvatars } from "@/lib/candidate-avatars";
import { cn } from "@/lib/utils";

const Photos = createContext<Record<string, string> | null>(null);
export function CandidateAvatars({ ids, children }: { ids: string[]; children: ReactNode }) {
  const query = useCandidateAvatars(ids);
  return <Photos.Provider value={query.data ?? {}}>{children}</Photos.Provider>;
}
export function CandidateAvatar({ userId, name, size = "md", className, fallbackClassName }: { userId: string; name?: string | null | undefined; size?: "sm" | "md" | "lg" | "xl"; className?: string | undefined; fallbackClassName?: string | undefined }) {
  const photos = useContext(Photos);
  const own = useCandidateAvatars(photos === null ? [userId] : [], photos === null);
  const url = (photos ?? own.data)?.[userId];
  const initials = applicantInitials(name);
  return <Avatar className={cn("shrink-0", { sm: "size-8", md: "size-10", lg: "size-14", xl: "size-24" }[size], url && "ring-2 ring-avatar-border", className)}>
    {url ? <AvatarImage key={url} src={url} alt={name ? `${name}'s photo` : "Profile photo"} className="object-cover" /> : null}
    <AvatarFallback className={cn("text-xs font-semibold", initials ? avatarTone(userId || name) : "bg-muted text-muted-foreground", fallbackClassName)}>{initials ?? <UserRound className="size-5" aria-hidden />}</AvatarFallback>
  </Avatar>;
}