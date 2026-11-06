import { UserRound } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { applicantName } from "@/lib/applicant-name";
import { cn } from "@/lib/utils";

export function ApplicantAvatar({ name, className }: { name?: string | null | undefined; className?: string }) {
  const label = applicantName(name);
  const initials = label.split(/\s+/).slice(0, 2).map(part => part[0]).join("");
  return <Avatar className={cn("size-10 shrink-0", className)}><AvatarFallback className="bg-ink text-xs font-semibold text-ink-foreground">{label === "Applicant" ? <UserRound className="size-5" aria-hidden /> : initials}</AvatarFallback></Avatar>;
}