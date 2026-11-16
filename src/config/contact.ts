/** Public contact configuration. */
export const FACEBOOK_URL = "https://www.facebook.com/jobsanytime";
export const INSTAGRAM_URL = "https://www.instagram.com/jobsanytimeofficial";

/** Only absolute HTTPS destinations can appear in the public footer. */
export function validSocialUrl(value: string): string | null {
  if (!/^https:\/\//i.test(value.trim())) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && url.hostname && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/** WhatsApp chat number, digits only (country code first). Empty = the chat button stays hidden. */
export const WHATSAPP_NUMBER = "+18452135591";

/** wa.me chat link for the configured number, or null while no number is set. */
export function whatsappChatLink(number: string = WHATSAPP_NUMBER): string | null {
  const digits = number.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}?text=Hi%20JobsAnytime` : null;
}
