import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/jobsanytime/WhatsAppIcon";
import { whatsappGroupLink } from "@/config/contact";
import { cn } from "@/lib/utils";

/** "Join our WhatsApp job group" (Aron Dec 5, visitors without an account). Hidden until WHATSAPP_GROUP_URL is set in config/contact.ts. */
export function WhatsAppGroupButton({ className, size = "lg" }: { className?: string; size?: "sm" | "lg" }) {
  const link = whatsappGroupLink();
  if (!link) return null;
  return (
    <Button asChild size={size} className={cn("gap-2 rounded-xl bg-wa-green text-primary-foreground hover:bg-wa-green/90", className)}>
      <a href={link} target="_blank" rel="noopener noreferrer"><WhatsAppIcon className="size-5" />Join our WhatsApp job group</a>
    </Button>
  );
}
