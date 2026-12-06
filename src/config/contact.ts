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
export const WHATSAPP_NUMBER = "+13292363223";

/** Public WhatsApp job group invite link (https://chat.whatsapp.com/...). Empty = "Join our WhatsApp job group" buttons stay hidden. */
export const WHATSAPP_GROUP_URL = "https://chat.whatsapp.com/JWZBLpKSEvt4MTjXtBKD4c";

/** The group invite link, only if it is a real https://chat.whatsapp.com/ link. */
export function whatsappGroupLink(url: string = WHATSAPP_GROUP_URL): string | null {
  const v = validSocialUrl(url);
  return v && new URL(v).hostname === "chat.whatsapp.com" ? v : null;
}

/** wa.me chat link for the configured number, or null while no number is set. */
export function whatsappChatLink(number: string = WHATSAPP_NUMBER): string | null {
  const digits = number.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}?text=Hi%20JobsAnytime` : null;
}

/** "+13292363223" -> "1-329-236-3223" */
export function displayWhatsAppNumber(n: string = WHATSAPP_NUMBER) {
  const d = n.replace(/\D/g, "");
  return d.length === 11 ? `${d[0]}-${d.slice(1, 4)}-${d.slice(4, 7)}-${d.slice(7)}` : n;
}

