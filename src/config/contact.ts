/** Public contact configuration. */

/** WhatsApp chat number, digits only (country code first). Empty = the chat button stays hidden. */
export const WHATSAPP_NUMBER = "+18452135591";

/** wa.me chat link for the configured number, or null while no number is set. */
export function whatsappChatLink(number: string = WHATSAPP_NUMBER): string | null {
  const digits = number.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}?text=Hi%20JobsAnytime` : null;
}
