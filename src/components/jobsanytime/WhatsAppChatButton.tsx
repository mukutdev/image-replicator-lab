import { whatsappChatLink } from "@/config/contact";
import { WhatsAppIcon } from "./WhatsAppIcon";

/**
 * Round WhatsApp chat button for public pages. Hidden until a number is set
 * in src/config/contact.ts. Sits above the mobile apply bar so it never
 * covers page buttons.
 */
export function WhatsAppChatButton() {
  const link = whatsappChatLink();
  if (!link) return null;
  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with JobsAnytime on WhatsApp"
      className="fixed bottom-24 right-4 z-40 flex size-14 items-center justify-center rounded-full bg-wa-green text-primary-foreground shadow-card-hover transition-transform hover:scale-105 lg:bottom-6 lg:right-6"
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
